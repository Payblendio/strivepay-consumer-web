export type AccountScope="PERSONAL"|"BUSINESS";

export const ACCOUNT_SCOPE_COOKIE="sp_account_scope";
export const ACCOUNT_SCOPE_HEADER="X-StrivePay-Account-Scope";
export const BUSINESS_ORGANIZATION_COOKIE="sp_business_organization";
export const BUSINESS_ORGANIZATION_HEADER="X-StrivePay-Organization-Id";

export type BusinessWorkspace={organizationId:string;legalName:string;role:string;companyStatus:string|null};
export type WorkspaceContext={workspaces:BusinessWorkspace[];personalAvailable:boolean;boundOrganizationId:string|null};
let renderedBusinessOrganization:string|null|undefined;

/** Keep existing tabs bound to the workspace that supplied their displayed account data. */
export function setRenderedBusinessOrganization(value:string|null|undefined){renderedBusinessOrganization=value;}

export function parseBusinessOrganization(value:string|null|undefined):string|null{
  const normalized=value?.trim().toLowerCase();
  return normalized&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(normalized)?normalized:null;
}

export function isWorkspaceContext(value:unknown):value is WorkspaceContext{
  if(!value||typeof value!=="object")return false;
  const context=value as Partial<WorkspaceContext>;
  return typeof context.personalAvailable==="boolean"&&(context.boundOrganizationId===null||Boolean(parseBusinessOrganization(context.boundOrganizationId)))
    &&Array.isArray(context.workspaces)&&context.workspaces.every(item=>item&&Boolean(parseBusinessOrganization(item.organizationId))&&typeof item.legalName==="string"&&["OWNER","ADMINISTRATOR","OPERATOR","VIEWER"].includes(item.role)&&(item.companyStatus===null||typeof item.companyStatus==="string"));
}

export function readBrowserBusinessOrganization():string|null{
  if(typeof document==="undefined")return null;
  if(renderedBusinessOrganization!==undefined)return renderedBusinessOrganization;
  const match=document.cookie.match(/(?:^|; )sp_business_organization=([^;]*)/);
  try{return parseBusinessOrganization(match?decodeURIComponent(match[1]):null);}catch{return null;}
}

export function parseAccountScope(value:string|null|undefined):AccountScope|null{
  if(!value)return null;
  const normalized=value.trim().toUpperCase();
  return normalized==="PERSONAL"||normalized==="BUSINESS"?normalized:null;
}

export function defaultAccountScope(hasBusinessMembership:boolean):AccountScope{
  return hasBusinessMembership?"BUSINESS":"PERSONAL";
}

export function hasBusinessMembershipHint(customer:{
  accountType?:string|null;
  hasBusinessMembership?:boolean;
  membershipRole?:string|null;
  organizationLegalName?:string|null;
  availableContexts?:string[]|null;
}){
  return Boolean(
    customer.accountType==="BUSINESS"
    ||customer.hasBusinessMembership
    ||customer.membershipRole
    ||customer.organizationLegalName
    ||customer.availableContexts?.includes("BUSINESS"),
  );
}

export function readBrowserAccountScope(hasBusinessMembership:boolean):AccountScope{
  if(typeof document==="undefined")return defaultAccountScope(hasBusinessMembership);
  const match=document.cookie.match(/(?:^|; )sp_account_scope=([^;]*)/);
  const fromCookie=parseAccountScope(match?decodeURIComponent(match[1]):null);
  if(fromCookie==="BUSINESS"&&!hasBusinessMembership)return "PERSONAL";
  return fromCookie??defaultAccountScope(hasBusinessMembership);
}

export function writeBrowserAccountScope(scope:AccountScope){
  if(typeof document==="undefined")return;
  document.cookie=`${ACCOUNT_SCOPE_COOKIE}=${scope}; Path=/; SameSite=Lax; Max-Age=2592000`;
}

export function scopeHeaders(scope:AccountScope,extra:HeadersInit={}):HeadersInit{
  const headers=new Headers(extra);headers.set(ACCOUNT_SCOPE_HEADER,scope);headers.set("Accept","application/json");
  const organization=readBrowserBusinessOrganization();
  if(scope==="BUSINESS"&&organization&&!headers.has(BUSINESS_ORGANIZATION_HEADER))headers.set(BUSINESS_ORGANIZATION_HEADER,organization);
  return Object.fromEntries(headers.entries());
}
