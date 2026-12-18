#!/usr/bin/env python3
"""Fail-closed compatibility check before publishing an in-place APK update.

Use the exact previously distributed APK and the proposed signed release.
This does not install anything, change any data, or certify database migration.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

PACKAGE = "org.amalona.app"
# Public signing-certificate fingerprint verified in the successful V6.5.92
# release build (GitHub Actions 50191247202). Not a private signing key.
OFFICIAL_CERT = "e92941f912c2e512687cd7e3a105ae4b756aac1d6ebb73022f1c6f819185910b"


def apk_identity(badging, verification):
    package_line = re.search(
        r"^package: name='([^']+)' versionCode='([0-9]+)' versionName='([^']+)'",
        badging, re.MULTILINE)
    if not package_line:
        raise ValueError("Cannot determine package identity")
    name, code, version = package_line.groups()
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Candidate/debug version is not an official release")
    if re.search(r"^application-debuggable\b", badging, re.MULTILINE):
        raise ValueError("Debuggable APK is not eligible for an official update")
    signers = re.findall(r"^Signer #\d+ certificate SHA-256 digest:\s*([0-9a-fA-F]{64})\s*$",
                         verification, re.MULTILINE)
    if [x.lower() for x in signers] != [OFFICIAL_CERT]:
        raise ValueError("APK signing certificate differs from the verified official release")
    if name != PACKAGE:
        raise ValueError("Package differs from the installed official app")
    return {"package": name, "versionCode": int(code), "versionName": version,
            "certificateSha256": OFFICIAL_CERT}


def verify_upgrade(old, new):
    if old["package"] != PACKAGE or new["package"] != PACKAGE:
        raise ValueError("Package identity mismatch")
    if old["certificateSha256"] != OFFICIAL_CERT or new["certificateSha256"] != OFFICIAL_CERT:
        raise ValueError("Signing identity mismatch")
    version = lambda x: tuple(map(int, x["versionName"].split(".")))
    if new["versionCode"] <= old["versionCode"] or version(new) <= version(old):
        raise ValueError("Version must strictly increase")
    return {"previous": old, "proposed": new, "compatiblePackageAndSignature": True,
            "migrationVerified": False, "published": False}


def run_tool(tool, *args):
    return subprocess.run([str(tool), *map(str, args)], check=True, text=True,
                          capture_output=True).stdout


def apk_sha256(path):
    digest=hashlib.sha256()
    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build-tools", type=Path, required=True)
    parser.add_argument("--previous-apk", type=Path, required=True)
    parser.add_argument("--new-apk", type=Path, required=True)
    args = parser.parse_args()
    aapt = args.build_tools / "aapt"
    apksigner = args.build_tools / "apksigner"
    def inspect(apk):
        identity=apk_identity(run_tool(aapt, "dump", "badging", apk),
                              run_tool(apksigner, "verify", "--print-certs", apk))
        return {**identity, "apkSha256": apk_sha256(apk)}
    result = verify_upgrade(inspect(args.previous_apk), inspect(args.new_apk))
    print(json.dumps(result, indent=2))
    print("Package/signature/version verified. Actual on-device data migration, cloud functionality and official publish remain separate gates.")


if __name__ == "__main__":
    main()
