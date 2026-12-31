import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location("upgrade",Path(__file__).resolve().parents[1]/"android"/"verify-inplace-upgrade.py")
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def fake_badging(package=m.PACKAGE,code=60592,version="6.5.92",debug=False):
    return f"package: name='{package}' versionCode='{code}' versionName='{version}' platformBuildVersionName='15'\n" + ("application-debuggable\n" if debug else "")

def signer(cert=m.OFFICIAL_CERT):
    return f"Signer #1 certificate SHA-256 digest: {cert}\n"

class UpgradeTests(unittest.TestCase):
    def identity(self, **kwargs):
        return m.apk_identity(fake_badging(**kwargs),signer())
    def test_strict_compatible_update(self):
        old=self.identity(code=60593,version="6.5.93")
        update=self.identity(code=70000,version="7.0.0")
        self.assertTrue(m.verify_upgrade(old,update)["compatiblePackageAndSignature"])
        self.assertFalse(m.verify_upgrade(old,update)["migrationVerified"])
        self.assertFalse(m.verify_upgrade(old,update)["published"])
    def test_side_by_side_and_debug_blocked(self):
        for kwargs in ({"package":"org.amalona.app.v7candidate"},{"package":"org.amalona.app.v7stage"},{"version":"7.0.0-dev"},{"debug":True}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                self.identity(**kwargs)
    def test_wrong_certificate_rejected(self):
        for verification in (signer("f"*64),"",signer()+signer("a"*64)):
            with self.subTest(verification=verification), self.assertRaises(ValueError):
                m.apk_identity(fake_badging(),verification)
    def test_downgrade_unchanged_or_mismatched_version_blocked(self):
        old=self.identity()
        for code,version in ((60591,"6.5.91"),(60592,"6.5.93"),(60593,"6.5.92"),(60591,"7.0.0")):
            with self.subTest(code=code,version=version), self.assertRaises(ValueError):
                m.verify_upgrade(old,self.identity(code=code,version=version))

if __name__ == "__main__":
    unittest.main()
