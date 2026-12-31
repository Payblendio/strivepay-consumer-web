"use client";

import {useState} from "react";
import {SettingsRow,accountIcons} from "@/components/account-page";
import {useDashboardCustomer,useDashboardFinance} from "@/components/dashboard-customer";
import {hasBusinessMembershipHint,type AccountScope} from "@/lib/account-scope";
import {apiErrorMessage} from "@/lib/api-error";
import {allowConfirmedSupportUnload,confirmSupportLeave} from "@/lib/use-support-unload-warning";
import {reloadWorkspace} from "@/lib/workspace-navigation";

export function SettingsScreen(){
  const [error,setError]=useState("");
  const customer=useDashboardCustomer();
  const {accountScope}=useDashboardFinance();
  const business=customer.accountType==="BUSINESS"||hasBusinessMembershipHint(customer);

  async function openScopedSetup(scope:AccountScope,href:string){
    if(!(await confirmSupportLeave()))return;
    setError("");
    if(scope==="BUSINESS"&&!customer.businessOrganizationId){allowConfirmedSupportUnload();reloadWorkspace(`/workspaces?returnTo=${encodeURIComponent(href)}`);return;}
    try{
      const response=await fetch("/api/account-scope",{
        method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},credentials:"same-origin",
        body:JSON.stringify({scope,...(scope==="BUSINESS"?{organizationId:customer.businessOrganizationId}:{})}),
      });
      if(!response.ok)throw new Error(apiErrorMessage(await response.json().catch(()=>null),"Your workspace could not be selected. Try again."));
      allowConfirmedSupportUnload();reloadWorkspace(href);
    }catch(problem){setError(problem instanceof Error?problem.message:"Your workspace could not be selected. Try again.");}
  }

  return <section className="dashboard-canvas dashboard-route-page buy-workspace account-workspace" aria-labelledby="settings-page-title">
    <header className="buy-toolbar">
      <p id="settings-page-title">Manage your profile, security, and setup.</p>
    </header>
    {error?<p role="alert" className="access-error">{error}</p>:null}
    <section className="buy-soft-section" aria-labelledby="settings-links-title">
      <header className="buy-soft-head">
        <div>
          <span className="overview-kicker">Account</span>
          <h2 id="settings-links-title">Settings</h2>
          <p>{business?"Company profile, team access, security, and onboarding.":"Profile, security, and onboarding shortcuts."}</p>
        </div>
      </header>
      <div className="account-settings-list" role="list">
        <SettingsRow href="/dashboard/profile" icon={accountIcons.profile} title="Profile" detail={customer.organizationLegalName||customer.email}/>
        {business?<SettingsRow href="/dashboard/settings/team" icon={accountIcons.team} title="Team" detail="Invite members and manage roles" onNavigate={()=>openScopedSetup("BUSINESS","/dashboard/settings/team")}/>:null}
        {business?<SettingsRow href="/dashboard/settings/sso" icon={accountIcons.sso} title="Company SSO" detail="SAML single sign-on for your team" onNavigate={()=>openScopedSetup("BUSINESS","/dashboard/settings/sso")}/>:null}
        <SettingsRow href="/dashboard/settings/notifications" icon={accountIcons.notifications} title="Notifications" detail="Push categories and rate digest currencies"/>
        <SettingsRow href="/dashboard/settings/security" icon={accountIcons.security} title="Security" detail="Password, authenticator, and devices"/>
        {hasBusinessMembershipHint(customer)?<>
          {customer.availableContexts?.includes("PERSONAL")?<SettingsRow href="/onboarding/personal" icon={accountIcons.setup} title="Personal setup" detail="Your identity check" onNavigate={()=>openScopedSetup("PERSONAL","/onboarding/personal")}/>:null}
          <SettingsRow href="/dashboard/accounts" icon={accountIcons.setup} title="Company money routes" detail="View or update company pay-in, payout, and crypto routes" onNavigate={()=>openScopedSetup("BUSINESS","/dashboard/accounts")}/>
        </>:
          <SettingsRow href={accountScope==="BUSINESS"?"/onboarding/business":"/onboarding/personal"} icon={accountIcons.setup} title="Account setup" detail="Compliance and verification"/>
        }
      </div>
    </section>
  </section>;
}
