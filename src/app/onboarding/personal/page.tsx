import {cookies} from "next/headers";
import {ComplianceWorkspace} from "@/components/compliance-workspace";
import {backend} from "@/lib/backend";
import {loadWorkspaceContext,requireWorkspaceCustomer} from "@/lib/dashboard-access";
import {ACCOUNT_SCOPE_COOKIE,parseAccountScope} from "@/lib/account-scope";
import {WorkspaceEntry} from "@/components/workspace-entry";

type OnboardingStatus={complianceStatus?:string|null};

export default async function PersonalOnboarding(){
  const {token,customer}=await requireWorkspaceCustomer("/onboarding/personal");
  const context=await loadWorkspaceContext(token);
  const scope=parseAccountScope((await cookies()).get(ACCOUNT_SCOPE_COOKIE)?.value);
  if(!context.personalAvailable||scope==="BUSINESS"||context.workspaces.length>0&&scope!=="PERSONAL")return <WorkspaceEntry context={context} email={customer.email} scope="PERSONAL" returnTo="/onboarding/personal"/>;
  const statusResponse=await backend("/v1/onboarding",{headers:{Authorization:`Bearer ${token}`}});
  const status=statusResponse.ok?await statusResponse.json() as OnboardingStatus:null;
  return <ComplianceWorkspace accountType="PERSONAL" initialComplianceApproved={status?.complianceStatus==="FULL_USER"} givenName={customer.givenName} familyName={customer.familyName} email={customer.email} country={customer.country} phoneE164={customer.phoneE164}/>;
}
