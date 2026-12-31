import type {Metadata} from "next";
import {AccessShell} from "@/components/access-shell";
import {WorkspacePicker} from "@/components/workspace-picker";
import {requireWorkspaceCustomer,loadWorkspaceContext} from "@/lib/dashboard-access";
import {safeReturnTo} from "@/lib/auth-access";

export const metadata:Metadata={title:"Choose workspace",robots:{index:false,follow:false}};

export default async function WorkspacesPage({searchParams}:{searchParams:Promise<{returnTo?:string}>}){
  const params=await searchParams;
  const destination=safeReturnTo(params.returnTo);
  const returnTo=destination.startsWith("/workspaces")?"/dashboard":destination;
  const {token,customer}=await requireWorkspaceCustomer(`/workspaces?returnTo=${encodeURIComponent(returnTo)}`);
  const context=await loadWorkspaceContext(token);
  return <AccessShell title="Choose your workspace." panelTitle="Choose workspace" copy="Select your personal account or a company to see its accounts, transactions and team.">
    <WorkspacePicker context={context} email={customer.email} returnTo={returnTo}/>
  </AccessShell>;
}
