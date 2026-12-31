"use client";

import {useState} from "react";
import Link from "next/link";
import {IconArrowRight,IconBuilding,IconLoader2,IconUser} from "@tabler/icons-react";
import type {AccountScope,WorkspaceContext} from "@/lib/account-scope";
import {apiErrorMessage} from "@/lib/api-error";
import {reloadWorkspace} from "@/lib/workspace-navigation";
import {signOut} from "@/lib/customer-auth";
import {loginHref} from "@/lib/auth-access";
import "./workspace-picker.css";

export function WorkspacePicker({context,email,returnTo,canCreateBusiness=false,personalSignInRequired=false}:{context:WorkspaceContext;email:string;returnTo:string;canCreateBusiness?:boolean;personalSignInRequired?:boolean}){
  const [busy,setBusy]=useState<string|null>(null);
  const [error,setError]=useState("");
  async function choose(scope:AccountScope,organizationId?:string){
    if(busy)return;setBusy(organizationId??"PERSONAL");setError("");
    try{
      const response=await fetch("/api/account-scope",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({scope,...(organizationId?{organizationId}:{})})});
      if(!response.ok)throw new Error(apiErrorMessage(await response.json().catch(()=>null),"Your workspace could not be selected. Try again."));
      // Account changes reset client caches, component state and open support sockets.
      reloadWorkspace(returnTo);
    }catch(problem){setError(problem instanceof Error?problem.message:"Your workspace could not be selected. Try again.");setBusy(null);}
  }
  return <div className="workspace-picker">
    <p className="workspace-picker-intro">Signed in as <strong>{email}</strong></p>
    {error?<p className="access-error" role="alert">{error}</p>:null}
    <div className="workspace-picker-options" aria-label="Available workspaces">
      {context.personalAvailable?<button className="workspace-picker-option" type="button" disabled={Boolean(busy)} onClick={()=>void choose("PERSONAL")}>
        <IconUser size={24}/><span><strong>Personal account</strong><small>Your own accounts and activity</small></span>{busy==="PERSONAL"?<IconLoader2 className="spin" size={20}/>:<IconArrowRight size={20}/>}
      </button>:null}
      {context.workspaces.map(workspace=><button className="workspace-picker-option" type="button" key={workspace.organizationId} disabled={Boolean(busy)} onClick={()=>void choose("BUSINESS",workspace.organizationId)}>
        <IconBuilding size={24}/><span><strong>{workspace.legalName}</strong><small>{workspace.role.charAt(0)+workspace.role.slice(1).toLowerCase()} · {workspace.companyStatus==="ACTIVE"?"Verified company":"Company verification pending"}</small></span>{busy===workspace.organizationId?<IconLoader2 className="spin" size={20}/>:<IconArrowRight size={20}/>}
      </button>)}
      {canCreateBusiness?<button className="workspace-picker-option" type="button" disabled={Boolean(busy)} onClick={()=>void choose("BUSINESS")}><IconBuilding size={24}/><span><strong>Set up your company</strong><small>Add the company profile before starting verification</small></span><IconArrowRight size={20}/></button>:null}
    </div>
    {personalSignInRequired?<><p>This company session cannot open personal setup. Sign in to your personal account to continue.</p><button type="button" className="compliance-secondary" onClick={()=>void signOut(()=>reloadWorkspace(loginHref(returnTo)))}>Sign out and continue</button></>:!context.personalAvailable&&!context.workspaces.length&&!canCreateBusiness?<p>No active workspace is available. Ask your company administrator to review your access, or <Link href="/contact">contact support</Link>.</p>:null}
    <p className="workspace-picker-note">You can change workspace from the account menu.</p>
  </div>;
}
