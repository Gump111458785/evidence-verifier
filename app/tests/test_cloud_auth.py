import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'app'), str(ROOT)]

from cloud_runtime.api import route
from cloud_runtime.store import CloudError
from test_cloud_api import Storage
from test_cloud_pipeline import FakeModel, TEXT


class CloudAuthTests(unittest.TestCase):
    def setUp(self):
        self.s = Storage()
        self.m = FakeModel()
        self.env = {'EV_CLOUD_ACCESS_CODE': 'x' * 32, 'EV_DEEPSEEK_API_KEY': 'fixture'}

    def call(self, method, path, body=None, headers=None):
        return route(method, path, headers or {}, body or {}, self.env, self.s, self.m)

    def test_public_self_registration_is_forbidden(self):
        with self.assertRaises(CloudError) as ctx:
            self.call('POST', '/api/auth/register', {'username': 'alice', 'email': 'alice@example.com', 'password': 'StrongPassword!1'})
        self.assertEqual(ctx.exception.status, 403)
        self.assertEqual(ctx.exception.code, 'invitation_only')

    def test_invited_account_login_session_and_isolated_owner(self):
        created = self.call(
            'POST',
            '/api/auth/admin/users',
            {
                'username': 'reviewer01',
                'email': 'reviewer01@example.com',
                'password': 'ReviewerPass!2026',
                'display_name': 'Reviewer 01',
                'role': 'member',
            },
            headers={'Authorization': 'Bearer ' + 'x' * 32},
        )
        self.assertEqual(created['user']['username'], 'reviewer01')

        login_res = self.call('POST', '/api/auth/login', {'identifier': 'reviewer01', 'password': 'ReviewerPass!2026'})
        self.assertTrue(login_res['authenticated'])
        token = login_res['session_token']
        cookie_headers = {'Cookie': f'ev_session={token}'}

        me = self.call('GET', '/api/auth/me', headers=cookie_headers)
        self.assertTrue(me['authenticated'])
        self.assertEqual(me['user']['username'], 'reviewer01')

        # Invited user can create a verification job using session cookie without knowing EV_CLOUD_ACCESS_CODE
        body = {
            'evidence': [{'id': 'E1', 'text': TEXT}],
            'relations': [{'subject': 'Analytical Engine', 'predicate': 'designed_by', 'object': 'Charles Babbage'}],
            'request_key': 'invited-user-job',
        }
        job = self.call('POST', '/api/verifications', body, headers=cookie_headers)
        self.assertEqual(job['state'], 'queued')

        # Non-admin user cannot access admin user list
        with self.assertRaises(CloudError) as ctx:
            self.call('GET', '/api/auth/admin/users', headers=cookie_headers)
        self.assertEqual(ctx.exception.status, 403)

        # Logout revokes session
        self.call('POST', '/api/auth/logout', headers=cookie_headers)
        me_after = self.call('GET', '/api/auth/me', headers=cookie_headers)
        self.assertFalse(me_after['authenticated'])

    def test_web_guest_login_five_use_limit_and_isolation(self):
        guest_login = self.call('POST', '/api/auth/guest')
        self.assertTrue(guest_login['authenticated'])
        self.assertTrue(guest_login['guest'])
        token = guest_login['session_token']
        self.assertRegex(token, r'^[a-f0-9]{64}$')
        self.assertEqual(guest_login['user']['guest_limit'], 5)
        self.assertEqual(guest_login['user']['guest_remaining'], 5)
        guest_headers = {'Cookie': f'ev_session={token}'}

        me = self.call('GET', '/api/auth/me', headers=guest_headers)
        self.assertTrue(me['authenticated'])
        self.assertTrue(me['user']['guest'])
        self.assertEqual(me['user']['guest_remaining'], 5)

        # Invalid input should not consume guest quota.
        with self.assertRaises(CloudError) as bad:
            self.call('POST', '/api/assist', {'question': '', 'answer': ''}, headers=guest_headers)
        self.assertEqual(bad.exception.status, 400)
        self.assertEqual(self.call('GET', '/api/auth/me', headers=guest_headers)['user']['guest_remaining'], 5)

        first_job_id = None
        for idx in range(5):
            payload = {
                'question': f'Q{idx}?',
                'answer': 'It opened in 1889.',
                'modes': ['predict'],
                'request_key': f'guest-req-{idx}',
            }
            job = self.call('POST', '/api/assist', payload, headers=guest_headers)
            if first_job_id is None:
                first_job_id = job['id']
            # Idempotent resume with same request_key must not consume a second use.
            replayed = self.call('POST', '/api/assist', payload, headers=guest_headers)
            self.assertEqual(replayed['id'], job['id'])
            while job['state'] == 'queued':
                job = self.call('POST', job['advance_path'], headers=guest_headers)
            self.assertEqual(job['state'], 'completed')

        # Re-clicking guest login with existing cookie preserves remaining usage instead of resetting to 5.
        reused = self.call('POST', '/api/auth/guest', headers=guest_headers)
        self.assertEqual(reused['session_token'], token)
        self.assertEqual(reused['user']['guest_remaining'], 0)

        # 6th review must fail with guest_limit_reached and make zero extra model calls.
        calls_before = len(self.m.calls)
        with self.assertRaises(CloudError) as capped:
            self.call(
                'POST',
                '/api/assist',
                {'question': 'Q6?', 'answer': 'It opened in 1889.', 'modes': ['predict']},
                headers=guest_headers,
            )
        self.assertEqual(capped.exception.status, 403)
        self.assertEqual(capped.exception.code, 'guest_limit_reached')
        self.assertEqual(len(self.m.calls), calls_before)

        # Restricted endpoints remain forbidden to guests.
        for method, path, body in (
            ('GET', '/api/verifications', None),
            ('GET', '/api/budget', None),
            ('POST', '/api/auth/profile', {'display_name': 'nope'}),
            ('POST', '/api/auth/password', {'current_password': 'a', 'new_password': 'StrongPassword!1'}),
            ('GET', '/api/auth/admin/users', None),
        ):
            with self.assertRaises(CloudError) as denied:
                self.call(method, path, body=body, headers=guest_headers)
            self.assertEqual(denied.exception.status, 403)

        # History works and a second guest session has its own 5 uses and cannot read first guest's jobs.
        self.assertEqual(self.call('GET', '/api/assist', headers=guest_headers)['total'], 5)
        other_tok = self.call('POST', '/api/auth/guest')['session_token']
        other_headers = {'Authorization': f'Bearer {other_tok}'}
        self.assertEqual(self.call('GET', '/api/auth/me', headers=other_headers)['user']['guest_remaining'], 5)
        with self.assertRaises(CloudError) as isolated:
            self.call('GET', f'/api/assist/{first_job_id}', headers=other_headers)
        self.assertEqual(isolated.exception.status, 404)

        # Guest logout revokes session cleanly.
        self.call('POST', '/api/auth/logout', headers=guest_headers)
        self.assertFalse(self.call('GET', '/api/auth/me', headers=guest_headers)['authenticated'])


if __name__ == '__main__':
    unittest.main()
