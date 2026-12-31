import {cookies} from "next/headers";
import {ComplianceWorkspace} from "@/components/compliance-workspace";
import {backend} from "@/lib/backend";
import {loadWorkspaceContext,requireWorkspaceCustomer} from "@/lib/dashboard-access";
import {ACCOUNT_SCOPE_COOKIE,BUSINESS_ORGANIZATION_COOKIE,parseAccountScope,parseBusinessOrganization} from "@/lib/account-scope";
import {WorkspaceEntry} from "@/components/workspace-entry";

type OnboardingStatus={complianceStatus?:string|null};

export default async function BusinessOnboarding(){
  const {token,customer}=await requireWorkspaceCustomer("/onboarding/business");
  const context=await loadWorkspaceContext(token),jar=await cookies();
  const scope=parseAccountScope(jar.get(ACCOUNT_SCOPE_COOKIE)?.value);
  const selected=context.workspaces.find(item=>item.organizationId===parseBusinessOrganization(jar.get(BUSINESS_ORGANIZATION_COOKIE)?.value));
  const initial=context.personalAvailable&&context.workspaces.length===0&&customer.accountType==="BUSINESS";
  if(scope!=="BUSINESS"||!selected&&!initial)return <WorkspaceEntry context={context} email={customer.email} scope="BUSINESS" returnTo="/onboarding/business" canCreateBusiness={initial}/>;
  const statusResponse=await backend("/v1/corporate/members/me/onboarding/status",{headers:{Authorization:`Bearer ${token}`}});
  const status=statusResponse.ok?await statusResponse.json() as OnboardingStatus:null;
  const ownerVerified=status?.complianceStatus==="FULL_USER";
  return <ComplianceWorkspace accountType="BUSINESS" membershipRole={selected?.role??"OWNER"} initialComplianceApproved={ownerVerified} givenName={customer.givenName} familyName={customer.familyName} email={customer.email} country={customer.country} phoneE164={customer.phoneE164}/>;
}
