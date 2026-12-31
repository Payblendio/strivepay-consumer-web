import {AccessShell} from "./access-shell";
import {WorkspacePicker} from "./workspace-picker";
import type {AccountScope,WorkspaceContext} from "@/lib/account-scope";

export function WorkspaceEntry({context,email,scope,returnTo,canCreateBusiness=false}:{context:WorkspaceContext;email:string;scope:AccountScope;returnTo:string;canCreateBusiness?:boolean}){
  const personal=scope==="PERSONAL";
  const choices=personal?{...context,workspaces:[]}:{...context,personalAvailable:false};
  return <AccessShell title="Continue in the right workspace." panelTitle={personal?"Personal setup":"Company setup"} copy={personal?"Your identity and personal money routes belong to your personal account.":"Choose the company whose profile, verification and money routes you want to manage."}>
    <h2>{personal?"Use your personal account":"Choose a company workspace"}</h2>
    <WorkspacePicker context={choices} email={email} returnTo={returnTo} canCreateBusiness={canCreateBusiness} personalSignInRequired={personal&&!context.personalAvailable}/>
  </AccessShell>;
}
