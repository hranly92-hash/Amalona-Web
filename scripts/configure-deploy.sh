#!/usr/bin/env bash
# Run once by the institutional Firebase project owner. No service-account keys are created.
set -euo pipefail
PROJECT=amalona-3c58f
NUMBER=852339330645
POOL=amalona-github-pool
PROVIDER=amalona-web-main
ACCOUNT=amalona-deploy
REPO_ID=1490357467
OWNER_ID=321959550
REPO=hranly92-hash/Amalona-Web
actual=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
[[ "$actual" == "$NUMBER" ]] || { echo "Project number mismatch. Stop."; exit 1; }
echo "This grants publishing of Hosting and Firestore rules to the approved GitHub release workflow only."
echo "Run only if the institution controls and trusts the repository and main branch."
read -r -p "Type AMALONA to approve this one-time configuration: " confirmation
[[ "$confirmation" == AMALONA ]] || { echo "Cancelled."; exit 1; }
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com --project="$PROJECT"
# Do not silently reuse or widen an existing identity provider.
if gcloud iam workload-identity-pools describe "$POOL" --location=global --project="$PROJECT" >/dev/null 2>&1; then
  echo "Pool already exists. Inspect the existing provider conditions before proceeding."
  exit 1
fi
if gcloud iam service-accounts describe "$ACCOUNT@$PROJECT.iam.gserviceaccount.com" --project="$PROJECT" >/dev/null 2>&1; then
  echo "Deployment account already exists. Inspect its access before proceeding."
  exit 1
fi
gcloud iam service-accounts create "$ACCOUNT" --display-name="Amalona release publishing" --project="$PROJECT"
SA="$ACCOUNT@$PROJECT.iam.gserviceaccount.com"
gcloud iam workload-identity-pools create "$POOL" --project="$PROJECT" --location=global --display-name="Amalona GitHub publishing"
gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
  --project="$PROJECT" --location=global --workload-identity-pool="$POOL" \
  --display-name="Amalona main release workflow" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.repository_owner_id=assertion.repository_owner_id" \
  --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.repository_owner_id == '$OWNER_ID' && assertion.ref == 'refs/heads/main' && assertion.workflow_ref == '$REPO/.github/workflows/deploy-firebase.yml@refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project="$PROJECT" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository_id/$REPO_ID" --condition=None
for role in roles/firebasehosting.admin roles/firebaserules.admin roles/serviceusage.apiKeysViewer roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="$role" --condition=None
done
echo "Add these non-secret GitHub Actions repository variables in the institution-controlled repo:"
echo "AMALONA_WIF_PROVIDER=projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
echo "AMALONA_DEPLOY_SERVICE_ACCOUNT=$SA"
echo "Keep AMALONA_AUTO_DEPLOY unset or false until the manual Publish tested Amalona release workflow succeeds."
echo "https://github.com/$REPO/settings/variables/actions"
echo "No billing plan, family records, or existing IAM owners were changed by this script."
