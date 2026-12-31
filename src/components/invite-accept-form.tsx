"use client";

import {FormEvent,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {IconLoader2} from "@tabler/icons-react";
import {isValidPhoneNumber,type Country,type Value} from "react-phone-number-input";
import {AccessShell} from "@/components/access-shell";
import {InternationalPhoneField} from "@/components/ui/international-phone-field";
import {acceptInvitation,previewInvitation,roleLabel,TeamApiError,type InvitationPreview} from "@/lib/team-api";
import {supportedCodes,useJurisdictions} from "@/lib/jurisdictions";
import {loginHref} from "@/lib/auth-access";
import {signOut} from "@/lib/customer-auth";
import {reloadWorkspace} from "@/lib/workspace-navigation";
import {parseBusinessOrganization} from "@/lib/account-scope";

export function InviteAcceptScreen(){
  const router=useRouter();
  const params=useSearchParams();
  const tokenFromUrl=params.get("token")??"";
  const {jurisdictions}=useJurisdictions();
  const residenceCodes=useMemo(()=>jurisdictions?supportedCodes(jurisdictions,"individual") as Country[]:[],[jurisdictions]);
  const [token,setToken]=useState(tokenFromUrl);
  const [preview,setPreview]=useState<InvitationPreview|null>(null);
  const [previewBusy,setPreviewBusy]=useState(Boolean(tokenFromUrl.trim()));
  const [previewError,setPreviewError]=useState("");
  const [givenName,setGivenName]=useState("");
  const [familyName,setFamilyName]=useState("");
  const [country,setCountry]=useState<Country|undefined>();
  const [phone,setPhone]=useState<Value|undefined>();
  const [phoneError,setPhoneError]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [signedInEmail,setSignedInEmail]=useState<string|null>(null);
  const [sessionBusy,setSessionBusy]=useState(false);
  const [workspaceSignInRequired,setWorkspaceSignInRequired]=useState(false);
  const [joinedOrganization,setJoinedOrganization]=useState<string|null>(null);

  const companyName=preview?.companyName?.trim()||"";
  const existingAccount=Boolean(preview?.existingAccount);
  const matchingSession=Boolean(signedInEmail&&signedInEmail.toLowerCase()===preview?.email.toLowerCase());
  const signInUrl=loginHref(`/invite?token=${encodeURIComponent(token.trim())}`);
  const ready=useMemo(()=>Boolean(token.trim()&&preview&&!previewBusy&&!previewError&&!sessionBusy&&(existingAccount?matchingSession:givenName.trim()&&familyName.trim()&&country&&password.length>=12)),[token,preview,previewBusy,previewError,sessionBusy,existingAccount,matchingSession,givenName,familyName,country,password]);

  useEffect(()=>{
    const value=token.trim();
    if(!value)return;
    let cancelled=false;
    void previewInvitation(value)
      .then(async next=>{
        if(cancelled)return;
        setPreview(next);setPreviewBusy(false);
        if(!next.existingAccount)return;
        setSessionBusy(true);
        const customer=await fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}})
          .then(async response=>response.ok?await response.json() as {email?:string}:null)
          .catch(()=>null);
        if(!cancelled){setSignedInEmail(typeof customer?.email==="string"?customer.email:null);setSessionBusy(false);}
      })
      .catch(problem=>{
        if(cancelled)return;
        setPreview(null);
        setPreviewBusy(false);
        setPreviewError(problem instanceof Error?problem.message:"Invitation is invalid or expired.");
      });
    return ()=>{cancelled=true;};
  },[token]);

  async function onSubmit(event:FormEvent){
    event.preventDefault();
    if(!ready||busy||(!existingAccount&&!country))return;
    setBusy(true);
    setError("");
    setPhoneError("");
    const phoneValue=typeof phone==="string"?phone.trim():"";
    if(!existingAccount&&phoneValue&&!isValidPhoneNumber(phoneValue)){
      setPhoneError("Enter a valid phone number for the selected country.");
      setBusy(false);
      return;
    }
    try{
      const accepted=await acceptInvitation(existingAccount?{token:token.trim()}:{
        token:token.trim(),
        givenName:givenName.trim(),
        familyName:familyName.trim(),
        country,
        phone:phoneValue||undefined,
        password,
      });
      if(accepted.workspaceSignInRequired){setJoinedOrganization(parseBusinessOrganization(accepted.organizationId));setWorkspaceSignInRequired(true);setBusy(false);return;}
      router.replace("/dashboard");
      router.refresh();
    }catch(problem){
      if(problem instanceof TeamApiError&&problem.status===401)setSignedInEmail(null);
      setError(problem instanceof Error?problem.message:"Invitation could not be accepted.");
      setBusy(false);
    }
  }

  const title=companyName?`Join ${companyName} on StrivePay.`:"Join your company workspace.";
  const copy=companyName
    ?`Accept your invitation to ${companyName}${preview?.role?` as ${roleLabel(preview.role)}`:""}. ${existingAccount?"Use your existing account and normal sign-in, including two-factor authentication.":"Create your account using the link sent to your own email address."}`
    :"Open the invitation sent to your email address to join the company workspace.";
  const panelTitle=companyName?`Join ${companyName}`:"Accept invitation";
  const submitLabel=companyName?`Join ${companyName}`:"Join business and continue";

  if(workspaceSignInRequired)return <AccessShell title="Invitation accepted." copy={`You have joined ${companyName||"the company"}. Sign in with an account authorized for this company to open its workspace.`} panelTitle="Invitation accepted">
    <div className="access-form team-invite-accept">
      <p role="status">Your membership is active. Your current sign-in has not been switched to {companyName||"the company"}.</p>
      <p>Use this company&apos;s single sign-on connection, or your regular account sign-in. Ask a company administrator if you need the correct sign-in connection.</p>
      {joinedOrganization?<button className="compliance-primary" type="button" onClick={()=>void signOut(()=>reloadWorkspace(`/api/auth/sso/company/${joinedOrganization}`))}>Sign in with the company</button>:null}
      <button className="compliance-secondary" type="button" onClick={()=>void signOut(()=>reloadWorkspace(loginHref("/workspaces?returnTo=%2Fdashboard")))}>Use regular account sign-in</button>
    </div>
  </AccessShell>;

  return (
    <AccessShell title={title} copy={copy} panelTitle={panelTitle}>
      <form className="access-form team-invite-accept" onSubmit={event=>void onSubmit(event)}>
        {companyName?(
          <div className="team-invite-company" role="status">
            <span>You&apos;re joining</span>
            <strong>{companyName}</strong>
            {preview?.role?<small>{roleLabel(preview.role)} · {preview.email}</small>:null}
          </div>
        ):null}
        <label className="compliance-field">
          <span>Invitation code</span>
          <input value={token} onChange={event=>{setToken(event.target.value);setPreview(null);setPreviewBusy(Boolean(event.target.value.trim()));setPreviewError("");setSignedInEmail(null);setSessionBusy(false);}} required placeholder="Paste invitation code" autoComplete="off"/>
        </label>
        {previewBusy?<p className="team-invite-preview-status">Checking invitation…</p>:null}
        {previewError?<p className="access-error" role="alert">{previewError}</p>:null}
        {existingAccount?<div className="team-invite-existing-account">
          {sessionBusy?<p role="status">Checking your sign-in…</p>:matchingSession?<p>Signed in as <strong>{signedInEmail}</strong>. Accept to join this company with your existing account.</p>:<>
            <p>Sign in as <strong>{preview?.email}</strong> to accept. Your password, profile and security settings stay unchanged.</p>
            {signedInEmail?<><p>You are currently signed in as {signedInEmail}.</p><button className="compliance-secondary" type="button" onClick={()=>void signOut(()=>window.location.assign(signInUrl))}>Use a different account</button></>:<Link className="compliance-secondary" href={signInUrl}>Sign in to accept invitation</Link>}
          </>}
        </div>:preview&&!previewBusy?<>
        <div className="team-invite-grid">
          <label className="compliance-field">
            <span>First name</span>
            <input value={givenName} onChange={event=>setGivenName(event.target.value)} required autoComplete="given-name"/>
          </label>
          <label className="compliance-field">
            <span>Last name</span>
            <input value={familyName} onChange={event=>setFamilyName(event.target.value)} required autoComplete="family-name"/>
          </label>
        </div>
        <InternationalPhoneField
          className="access-phone-fields"
          country={country}
          value={phone}
          allowedCountries={residenceCodes}
          error={phoneError}
          onCountryChange={next=>{
            setCountry(next);
            setPhone(undefined);
            setPhoneError("");
          }}
          onChange={value=>{
            setPhone(value);
            setPhoneError("");
          }}
        />
        <label className="compliance-field">
          <span id="invite-password-label">Create password</span>
          <input type="password" aria-labelledby="invite-password-label" aria-describedby="invite-password-hint" value={password} onChange={event=>setPassword(event.target.value)} required minLength={12} autoComplete="new-password"/>
          <small id="invite-password-hint">At least 12 characters with upper, lower, and a number</small>
        </label>
        </>:null}
        {error?<p className="access-error" role="alert">{error}</p>:null}
        <button className="compliance-primary" type="submit" disabled={!ready||busy||Boolean(previewError)}>
          {busy?<IconLoader2 className="spin" size={16}/>:null}
          {submitLabel}
        </button>
      </form>
    </AccessShell>
  );
}
