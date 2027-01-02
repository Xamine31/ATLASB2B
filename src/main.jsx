import Recovery from './Recovery';
import OfferPreview from './OfferPreview';
import './v132.css';
import {subscribe,getCurrency,chooseCurrency,refreshCurrencies} from './currency';
import {SalesTerms} from './V13Extras';
import React,{useEffect,useState,useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import PasswordField from './PasswordField';
import sidebarLogo from './natstay-sidebar-logo.webp';
import authLogo from './natstay-brand.webp';
import {supabase,configured,euro,iso} from './supabase';
import {parseNatstay,exportRates} from './excel';
import {LayoutDashboard,Hotel,Building2,Users,Plug,ClipboardList,LogOut,Upload,Download,Plus,ShieldCheck,Search,Check,Clock,Images,RefreshCw,Wallet,AlertCircle,Menu} from 'lucide-react';
import FinancePanel from './FinancePanel';
import FinanceActions from './FinanceActions';
import HotelWorkspace from './HotelWorkspace';
import SearchJourney from './SearchJourney';
import ContractsPanel from './ContractsPanel';
import AgencyConditions from './AgencyConditions';
import AccountSettings from './AccountSettings';
import PartnersPages from './PartnersPages';
import RoleDashboard from './RoleDashboard';
import AvailabilityPanel from './AvailabilityPanel';
import RateVariantsPanel from './RateVariantsPanel';
import SupportFAQ from './SupportFAQ';
import AgencyTeam from './AgencyTeam';
import VoucherPanel from './VoucherPanel';
import BillingSettings from './BillingSettings';
import PartnerSettlements from './PartnerSettlements';
import {LanguageProvider,useLanguage,LanguageSwitcher} from './i18n';
import {Settings,ChevronRight,PanelLeftClose,PanelLeftOpen,X,UserCircle2,Bell,ArrowLeft} from 'lucide-react';
import './v9.css';
import './style.css';
import './nat-v11.css';
import './nat-v12.css';
import './nat-v12-1.css';
import './nat-v12-2.css';
import './nat-v12-3.css';
import './nat-v12-5.css';
import './nat-v12-7.css';
import './natstay.css';

const cn=(...v)=>v.filter(Boolean).join(' ');
const $=async (promise)=>{const {data,error}=await promise;if(error)throw new Error(error.message);return data};
const BOARDS=['RO','BB','HB','FB','ALL IN'];
const normalizeRoute=()=>{const hash=decodeURIComponent(window.location.hash||'#/dashboard');return hash.startsWith('#/')?hash.slice(1):'/dashboard'};
const recoveryRequested=new URLSearchParams(location.search).get('recovery')==='1';
function App(){
 const [recovery,setRecovery]=useState(recoveryRequested),[recoveryVerified,setRecoveryVerified]=useState(false),[recoverySuccess,setRecoverySuccess]=useState(false);
 const {t,lang,setLang}=useLanguage();
 const fx=React.useSyncExternalStore(subscribe,getCurrency);
 useEffect(()=>{refreshCurrencies();const timer=setInterval(refreshCurrencies,3600000);return()=>clearInterval(timer)},[]);
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[agencyName,setAgencyName]=useState(''),[approved,setApproved]=useState(null),[route,setRoute]=useState(normalizeRoute),[loading,setLoading]=useState(true),[err,setErr]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[mobileMenu,setMobileMenu]=useState(false),[compact,setCompact]=useState(false),[authProblem,setAuthProblem]=useState(''),[authAttempt,setAuthAttempt]=useState(0);
 useEffect(()=>{if(!profile?.id||!supabase)return;supabase.from('profiles').update({preferred_language:lang}).eq('id',profile.id).then(()=>{})},[lang,profile?.id]);
 const notify=(message)=>{setNotice(message);setErr('');setRefresh(n=>n+1)},fail=ex=>{const message=(ex?.message||String(ex)).replace(/\b(?:NETSTAY|NETBEDS|NATBEDS)\b/g,"NATSTAY");console.error('[NATSTAY]',ex);setErr(/supabase|postgres|database|schema cache|row.level security|permission denied|sqlstate|invalid input syntax|\bRPC\b|\bJWT\b/i.test(message)?'Cette opération n’a pas pu aboutir. Réessayez ou contactez le support NATSTAY.':message);setNotice('')};
 const reload=()=>setRefresh(n=>n+1);
 const [logoFailed,setLogoFailed]=useState(false),[signingOut,setSigningOut]=useState(false);
 // Keep page scrolling separate from the mobile navigation drawer.
 useEffect(()=>{
  if(!mobileMenu)return;
  const mq=window.matchMedia('(max-width: 850px), (max-width: 1100px) and (max-height: 500px)');
  if(!mq.matches){setMobileMenu(false);return;}
  const root=document.documentElement,body=document.body;
  const rootOverflow=root.style.overflow,bodyOverflow=body.style.overflow;
  root.style.overflow='hidden';body.style.overflow='hidden';
  const closeOnDesktop=()=>{if(!mq.matches)setMobileMenu(false)};
  const closeOnEscape=e=>{if(e.key==='Escape')setMobileMenu(false)};
  window.addEventListener('resize',closeOnDesktop);
  window.addEventListener('keydown',closeOnEscape);
  return ()=>{root.style.overflow=rootOverflow;body.style.overflow=bodyOverflow;window.removeEventListener('resize',closeOnDesktop);window.removeEventListener('keydown',closeOnEscape)};
 },[mobileMenu]);
 async function mobileSignOut(){if(signingOut)return;setSigningOut(true);try{const {error}=await supabase.auth.signOut();if(error)throw error;setMobileMenu(false)}catch(ex){fail(ex)}finally{setSigningOut(false)}}
 useEffect(()=>{let mounted=true;setAgencyName('');if(profile?.role!=='agency'||!profile.agency_id)return;supabase.from('agencies').select('name').eq('id',profile.agency_id).maybeSingle().then(({data,error})=>{if(mounted&&!error)setAgencyName(data?.name||'')});return()=>{mounted=false}},[profile?.id,profile?.role,profile?.agency_id,refresh]);
 const navigate=(path)=>{window.location.hash='#'+path;setMobileMenu(false);setErr('');window.scrollTo({top:0,behavior:'instant'})};
 useEffect(()=>{const sync=()=>setRoute(normalizeRoute());window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[]);
 useEffect(()=>{
  if(!supabase){setLoading(false);return;}
  let active=true;
  let finished=false;
  setLoading(true);
  setAuthProblem('');
  const complete=(message='')=>{
    if(!active||finished)return;
    finished=true;
    clearTimeout(timer);
    setAuthProblem(message);
    setLoading(false);
  };
  const timer=setTimeout(()=>{
    complete('La connexion au service est momentanément indisponible. Réessayez.');
  },12000);
  // Listening for INITIAL_SESSION also prevents an indefinite screen while getUser hangs.
  const {data:auth}=supabase.auth.onAuthStateChange((event,session)=>{
    if(!active)return;
    if(event==='PASSWORD_RECOVERY'){setRecovery(true);setRecoveryVerified(true);setUser(session?.user||null);complete();return;}
    if(event==='INITIAL_SESSION'||event==='SIGNED_IN'||event==='SIGNED_OUT'){
      setUser(session?.user||null);
      setProfile(null);
      complete();
    }
  });
  supabase.auth.getUser().then(({data,error})=>{
    if(!active||finished)return;
    if(error){
      if(error.status===401||error.status===403){setUser(null);complete();return;}
      complete('Impossible de vérifier votre session : '+error.message);
      return;
    }
    setUser(data?.user||null);
    complete();
  }).catch(e=>{
    if(active&&!finished)complete('Erreur de connexion : '+(e?.message||String(e)));
  });
  return()=>{active=false;clearTimeout(timer);auth.subscription.unsubscribe()};
 },[authAttempt]);
 useEffect(()=>{
  if(!profile||profile.role==='admin'||!supabase){setApproved(profile?.role==='admin'?true:null);return;}
  let alive=true;
  const check=async()=>{const table=profile.role==='dmc'?'dmcs':'agencies',key=profile.role==='dmc'?profile.dmc_id:profile.agency_id;
    if(!key){if(alive)setApproved(false);return;}
    const {data,error}=await supabase.from(table).select('approved,archived_at').eq('id',key).single();
    if(alive)setApproved(error?false:Boolean(data?.approved&&!data?.archived_at));
  };
  check();const timer=setInterval(check,15000);const focus=()=>check();window.addEventListener('focus',focus);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',focus)};
 },[profile?.id,profile?.role,profile?.agency_id,profile?.dmc_id]);
 useEffect(()=>{if(!user){setProfile(null);return}let active=true;const timeout=new Promise((_,reject)=>setTimeout(()=>reject(new Error('Le chargement de votre compte prend trop de temps. Réessayez.')),12000));Promise.race([$(supabase.from('profiles').select('*').eq('id',user.id).single()),timeout]).then(p=>{if(!active)return;setProfile(p);try{if(!localStorage.getItem('natstay-lang')&&!localStorage.getItem('natbeds-lang')&&p.preferred_language)setLang(p.preferred_language)}catch{}}).catch(e=>{if(active)fail(e)});return()=>{active=false}},[user,refresh]);
 if(!configured)return <main className="setup"><h1>NATSTAY</h1><p>Le service est temporairement indisponible.</p><p>Contactez l'assistance NATSTAY si le problème persiste.</p></main>;
 if(loading)return <div className="center">Ouverture de votre espace NATSTAY…</div>;
 if(authProblem)return <main className="setup"><h1>NATSTAY</h1><p>{authProblem}</p><p>Vérifiez votre connexion Internet ou contactez l'assistance.</p><button className="primary" onClick={()=>setAuthAttempt(n=>n+1)}>Réessayer la connexion</button></main>;
 if(recovery)return <Recovery user={recoveryVerified?user:null} onDone={(success)=>{setRecoverySuccess(success===true);setRecovery(false);setRecoveryVerified(false);history.replaceState(null,'',location.pathname);setUser(null);setProfile(null)}}/>;
 if(!user)return <Auth fail={fail} err={err} recoverySuccess={recoverySuccess}/>;
 if(!profile)return <div className="center">{err||'Chargement du compte…'} <button onClick={reload}>Réessayer</button></div>;
 const admin=profile.role==='admin',dmc=profile.role==='dmc',agency=profile.role==='agency';
 const primary=admin?[
  ['dashboard','Vue d’ensemble',LayoutDashboard],['bookings','Réservations',ClipboardList],['hotels','Catalogue hôtels',Hotel],['offer-preview','Visualisation des offres',Search],['contracts','Contrats hôteliers',ClipboardList],['partners','Agences & DMC/Partenaires',Users],['conditions','Conditions agences',ShieldCheck],['transport','Vols & transferts (à venir)',Plug],['finance','Centre financier',Wallet],['sales-terms','Conditions de vente',ShieldCheck],['faq','FAQ & support',ShieldCheck]
 ]:dmc?[
  ['dashboard','Vue d’ensemble',LayoutDashboard],['hotels','Mes établissements',Hotel],['offer-preview','Visualisation des offres',Search],['contracts','Mes contrats',ClipboardList],['bookings','Demandes reçues',ClipboardList],['finances-dmc','Mes règlements',Wallet],['sales-terms','Conditions de vente',ShieldCheck],['faq','FAQ & support',ShieldCheck]
 ]:[
  ['dashboard','Vue d’ensemble',LayoutDashboard],['search','Rechercher un hôtel',Search],['bookings','Mes réservations',ClipboardList],['finance','Mon portefeuille',Wallet],['agency-team','Mon équipe',Users],['sales-terms','Conditions de vente',ShieldCheck],['faq','FAQ & support',ShieldCheck]
 ];
 const base=route.split('/')[1]||'dashboard',current=primary.find(x=>x[0]===base),title=base==='settings'?'Mon compte':current?.[1]||'NATSTAY';
 const isAllowed=base==='settings'||primary.some(x=>x[0]===base);
 return <div className={cn('app-frame',compact&&'sidebar-compact')}>
  {mobileMenu&&<button className="mobile-backdrop" aria-label="Fermer le menu" onClick={()=>setMobileMenu(false)}/>}
  <aside id="natstay-navigation" className={cn('sidebar v9-sidebar',mobileMenu&&'mobile-visible')}>
   <div className="nat-drawer-header"><button className="v9-logo nat-brand nat-brand-compact" onClick={()=>navigate('/dashboard')} aria-label="Accueil NATSTAY">{logoFailed?<span className="nat-mobile-brand-fallback">NATSTAY</span>:<img className="nat-brand-v11" src={sidebarLogo} onError={()=>setLogoFailed(true)} alt="NATSTAY — B2B Hotel & Travel Platform"/>}</button><button type="button" className="nat-mobile-close" aria-label="Fermer le menu" onClick={()=>setMobileMenu(false)}><X size={20}/></button></div><div className="nat-drawer-scroll"><LanguageSwitcher/><label className="v13-currency">Devise<select aria-label="Devise" value={fx.currency} onChange={e=>chooseCurrency(e.target.value)}>{['EUR','USD','GBP'].map(c=><option key={c} value={c} disabled={!fx.rates[c]}>{c}</option>)}</select><small>{fx.date?'Taux indicatifs · '+fx.date:'Taux indisponibles · EUR'}{fx.state==='cached'?' (dernier taux connu)':''}</small><small>Facturation et saisies : EUR</small></label>
   <div className="sidebar-label">{admin?'ADMINISTRATION':dmc?'DMC / PARTENAIRE':'ESPACE AGENCE'}</div>
   <nav className="v9-nav" aria-label="Navigation principale">{primary.map(([id,label,Icon])=><button key={id} title={label} onClick={()=>navigate('/'+id)} className={cn('nav',base===id&&'active')}><Icon size={19}/><span>{t(label)}</span>{base===id&&<ChevronRight className="nav-chevron" size={16}/>}</button>)}</nav>
   <div className="sidebar-bottom"><button className={cn('nav',base==='settings'&&'active')} onClick={()=>navigate('/settings')}><Settings size={19}/><span>{t('Paramètres du compte')}</span></button><div className="sidebar-person"><span className="avatar avatar-round">{profile.avatar_url?<img src={profile.avatar_url} alt=""/>:((agency&&agencyName)||profile.company||profile.display_name||'N')?.[0]?.toUpperCase()}</span><span className="person-meta"><b>{(agency&&agencyName)||profile.company||profile.display_name||'Mon compte'}</b><small>{profile.email}</small></span><button aria-label="Se déconnecter" className="signout" disabled={signingOut} onClick={mobileSignOut} title="Déconnexion"><LogOut size={17}/></button></div></div></div><div className="nat-drawer-actions"><button type="button" className="nat-mobile-logout" disabled={signingOut} onClick={mobileSignOut}><LogOut size={19}/> <span>{t('Déconnexion')}</span></button></div>
  </aside>
  <div className="v9-content"><header className="v9-topbar"><div className="topbar-left"><button className="mobile-menu-btn" onClick={()=>setMobileMenu(v=>!v)} aria-expanded={mobileMenu} aria-controls="natstay-navigation" aria-label="Ouvrir la navigation"><Menu size={22}/></button><button className="collapse-btn" onClick={()=>setCompact(v=>!v)} title="Réduire la navigation">{compact?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}</button><span className="crumb">NATSTAY</span><ChevronRight size={14} className="crumb-separator"/><strong>{t(title)}</strong></div><div className="topbar-right"><span className="mode-label">PORTAIL PROFESSIONNEL</span><button className="top-account" onClick={()=>navigate('/settings')} title="Mon compte">{profile.avatar_url?<img src={profile.avatar_url} alt="Compte"/>:<UserCircle2 size={25}/>}</button><button type="button" className="nat-mobile-top-logout" onClick={mobileSignOut} disabled={signingOut} aria-label="Se déconnecter" title="Déconnexion"><LogOut size={21}/></button></div></header>
  <main data-currency={fx.currency} className={cn("v9-main",base==='search'&&agency&&"nat-search-main")} key={base}>
   {err&&<div className="alert bad" role="alert"><AlertCircle size={18}/><span>{err}</span><button onClick={()=>setErr('')} aria-label="Fermer">×</button></div>}
   {notice&&<div className="alert good" role="status"><Check size={18}/><span>{notice}</span><button onClick={()=>setNotice('')} aria-label="Fermer">×</button></div>}
   {profile.role!=='admin'&&approved!==true?<div className="pending-overlay card"><div className="pending-icon">⏳</div><h2>{approved===null?'Vérification de votre compte…':'Compte en attente de validation'}</h2><p>L’administrateur NATSTAY doit approuver votre compte pour activer les réservations, la gestion hôtelière et les opérations financières.</p><div className="pending-preview"><span>Recherche d’hôtels</span><span>Réservations</span><span>Disponibilités</span><span>Finances</span></div><p>Cette page se met à jour automatiquement après approbation.</p></div>
   :!isAllowed?<div className="card"><h2>Page indisponible</h2><p>Cette page n'est pas disponible pour votre rôle.</p><button onClick={()=>navigate('/dashboard')}>Retour à l'accueil</button></div>
    :base==='dashboard'?<RoleDashboard profile={profile} navigate={navigate} refresh={refresh}/>
    :base==='settings'?<AccountSettings profile={profile} notify={notify} fail={fail} onSaved={reload} onBack={()=>navigate('/dashboard')}/>
    :base==='partners'&&admin?<PartnersPages route={route} navigate={navigate} notify={notify} fail={fail}/>
    :base==='transport'&&admin?<div className="card form-card"><h2>Vols et transferts</h2><p>Les services de vols et de transferts seront prochainement disponibles. </p></div>
    :base==='availability'&&!agency?<AvailabilityPanel profile={profile} route={route} navigate={navigate} notify={notify} fail={fail}/>
    :base==='rates-v11'&&!agency?<RateVariantsPanel profile={profile} route={route} notify={notify} fail={fail}/>
    :base==='sales-terms'?<SalesTerms profile={profile} notify={notify} fail={fail}/>:base==='faq'?<SupportFAQ profile={profile}/>
    :base==='agency-team'&&agency?<AgencyTeam profile={profile} notify={notify} fail={fail}/>
    :base==='offer-preview'&&!agency?<OfferPreview profile={profile}/ >
    :base==='hotels'?<HotelWorkspace profile={profile} route={route} navigate={navigate} notify={notify} fail={fail}/>
    :base==='contracts'&&!agency?<ContractsPanel profile={profile} route={route} navigate={navigate} notify={notify} fail={fail}/>
    :base==='conditions'&&admin?<AgencyConditions route={route} navigate={navigate} notify={notify} fail={fail}/>
    :base==='finances-dmc'&&dmc?<PartnerSettlements profile={profile} notify={notify} fail={fail}/>
    :base==='finance'&&!dmc?(route!=='/finance'?<FinanceActions profile={profile} route={route} navigate={navigate} notify={notify} fail={fail}/>:<FinancePanel profile={profile} route={route} navigate={navigate} key={refresh} notify={notify} fail={fail}/>)
    :base==='search'&&agency?<SearchJourney route={route} navigate={navigate} key={refresh} notify={notify} fail={fail}/>
    :base==='bookings'?<Bookings route={route} navigate={navigate} key={refresh} profile={profile} notify={notify} fail={fail}/>
    :<div className="card"><h2>Contenu indisponible</h2><button onClick={()=>navigate('/dashboard')}>Retour au tableau de bord</button></div>}
   <footer className="v9-footer"><span>© {new Date().getFullYear()} NATSTAY · Plateforme de distribution B2B</span><span>Partenaires · Hôtels · Réservations</span></footer>
  </main></div>
 </div>;
}

function Auth({fail,err,recoverySuccess}){const {t,lang}=useLanguage();const [mode,setMode]=useState('login'),[accountType,setAccountType]=useState('agency'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[message,setMessage]=useState(recoverySuccess?t('Mot de passe modifié. Vous pouvez vous connecter.'):''),[busy,setBusy]=useState(false);async function submit(e){e.preventDefault();setBusy(true);setMessage('');try{if(mode==='forgot'){await $(supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+import.meta.env.BASE_URL+'?recovery=1'}));setMessage(t('Si un compte existe, un lien de réinitialisation vous sera envoyé.'));return;}if(mode==='register'){await $(supabase.auth.signUp({email,password,options:{data:{name,account_type:accountType,preferred_language:lang}}}));setMessage('Compte créé. Confirme ton email si nécessaire. L’administrateur devra approuver ton accès.')}else await $(supabase.auth.signInWithPassword({email,password}));}catch(e){fail(e)}finally{setBusy(false)}}return <div className="auth"><section className="auth-hero"><div className="nat-auth-brand"><img src={authLogo} alt="NATSTAY"/><LanguageSwitcher/></div><div><p className="eyebrow">PLATEFORME HÔTELIÈRE B2B</p><h1>Un réseau.<br/><em>Une nouvelle</em><br/>façon de réserver.</h1><p>Un espace dédié aux agences de voyage, aux partenaires réceptifs et à notre équipe.</p></div><small>© NATSTAY · Réservation hôtelière B2B</small></section><section className="auth-form"><form onSubmit={submit} className="card login"><p className="eyebrow">ESPACE SÉCURISÉ</p><h2>{mode==='forgot'?t('Mot de passe oublié ?'):mode==='login'?'Bienvenue':'Créer un compte'}</h2><p>{mode==='forgot'?t('Indiquez votre adresse email professionnelle.'):mode==='login'?'Connectez-vous à votre espace professionnel.':'Choisissez votre activité. Le compte sera activé après validation administrative.'}</p>{mode==='register'&&<label>Nom / agence<input required value={name} onChange={e=>setName(e.target.value)}/></label>}{mode==='register'&&<label>Type de compte<select value={accountType} onChange={e=>setAccountType(e.target.value)}><option value="agency">Agence de voyages</option><option value="dmc">DMC / Partenaire hôtelier</option></select></label>}<label>Email professionnel<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{mode!=='forgot'&&<PasswordField key={mode} label="Mot de passe" required minLength={6} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)}/>}<button type="button" className="link" onClick={()=>{setMode(mode==='forgot'?'login':'forgot');setMessage('');setPassword('')}}>{t(mode==='forgot'?'Retour à la connexion':'Mot de passe oublié ?')}</button>{err&&<div className="alert bad">{err}</div>}{message&&<div className="alert good">{message}</div>}<button className="primary" disabled={busy}>{busy?'Un instant…':mode==='forgot'?t('Envoyer le lien'):mode==='login'?'Se connecter':'Créer le compte'}</button><button type="button" className="link" onClick={()=>{setMode(mode==='login'?'register':'login');setPassword('');setMessage('')}}>{mode==='login'?'Créer un compte professionnel':'J’ai déjà un compte'}</button></form></section></div>}
function Stat({label,value,icon:Icon}){return <div className="stat"><span><Icon size={18}/></span><strong>{value}</strong><small>{label}</small></div>}
function UsersPanel({notify,fail}){const [profiles,setProfiles]=useState([]),[agencies,setAgencies]=useState([]),[dmcs,setDmcs]=useState([]);useEffect(()=>{Promise.all([$(supabase.from('profiles').select('*').order('created_at',{ascending:false})),$(supabase.from('agencies').select('*')),$(supabase.from('dmcs').select('*'))]).then(([p,a,d])=>{setProfiles(p);setAgencies(a);setDmcs(d)}).catch(fail)},[]);const run=async(u,role,approved)=>{try{await $(supabase.rpc('admin_set_user',{p_user:u.id,p_role:role,p_approve:approved}));notify('Compte mis à jour')}catch(e){fail(e)}};const markup=async(id,n)=>{try{await $(supabase.from('agencies').update({markup_percent:Number(n)}).eq('id',id));notify('Marge modifiée')}catch(e){fail(e)}};return <div className="card"><h2>Gestion des comptes</h2><p>Les nouvelles inscriptions sont des agences inactives. L’admin peut les valider ou les convertir en partenaire DMC.</p><div className="table-scroll"><table><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Validation</th><th>Marge</th><th>Actions</th></tr></thead><tbody>{profiles.map(u=>{let ag=agencies.find(x=>x.id===u.agency_id),d=dmcs.find(x=>x.id===u.dmc_id);return <tr key={u.id}><td><b>{u.display_name||'Compte'}</b><small>{u.email}</small></td><td><span className="pill">{u.role}</span></td><td>{u.role==='admin'?'—':(ag?.approved||d?.approved)?'Validé':'En attente'}</td><td>{ag?<input style={{width:76}} type="number" min="0" max="100" defaultValue={ag.markup_percent} onBlur={e=>markup(ag.id,e.target.value)}/>: '—'}</td><td>{u.role==='agency'&&<div className="actions"><button onClick={()=>run(u,'agency',!ag?.approved)}>{ag?.approved?'Suspendre':'Valider agence'}</button><button onClick={()=>run(u,'dmc',true)}>Convertir en DMC</button></div>}{u.role==='dmc'&&<button onClick={()=>run(u,'dmc',!d?.approved)}>{d?.approved?'Suspendre':'Valider DMC'}</button>}</td></tr>})}</tbody></table></div></div>}
function Suppliers({notify,fail}){const [rows,setRows]=useState([]),[name,setName]=useState(''),[adapter,setAdapter]=useState(''),[notes,setNotes]=useState('');useEffect(()=>{$(supabase.from('api_suppliers').select('*').order('name')).then(setRows).catch(fail)},[]);async function add(e){e.preventDefault();try{await $(supabase.from('api_suppliers').insert({name,adapter,notes}));notify('Fournisseur ajouté au catalogue — aucun connecteur actif')}catch(e){fail(e)}}return <><div className="card"><h2>Fournisseurs API partenaires</h2><p>Réservé à l’admin. V1 : registre de partenaires uniquement. Les connexions aux partenaires sont administrées dans cet espace.</p><form className="formgrid" onSubmit={add}><label>Nom fournisseur<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Hotelbeds"/></label><label>Adaptateur prévu<input required value={adapter} onChange={e=>setAdapter(e.target.value)} placeholder="hotelbeds"/></label><label>Notes<input value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Contrat, statut…"/></label><button className="primary">Ajouter</button></form></div><div className="card"><h3>Registre</h3>{rows.length?rows.map(x=><div className="listrow" key={x.id}><b>{x.name}</b><span>{x.adapter}</span><span className="pill">Configuration seulement</span></div>):<p>Aucun fournisseur enregistré.</p>}</div></>}
function SearchPanel({notify,fail}){const [city,setCity]=useState(''),[checkin,setCheckin]=useState(new Date(Date.now()+86400000).toISOString().slice(0,10)),[checkout,setCheckout]=useState(new Date(Date.now()+2*86400000).toISOString().slice(0,10)),[rows,setRows]=useState([]),[loading,setLoading]=useState(false),[guest,setGuest]=useState(''),[roomsByKey,setRoomsByKey]=useState({}),[promosByHotel,setPromosByHotel]=useState({});async function search(e){e.preventDefault();setLoading(true);try{let data=await $(supabase.rpc('hotel_offers',{p_checkin:checkin,p_checkout:checkout,p_city:city}));setRows(data);
const ids=[...new Set(data.map(x=>x.hotel_id))];
if(ids.length){const [roomResult,promoResult]=await Promise.all([supabase.from('room_types').select('hotel_id,name,display_name,description,photo_url').in('hotel_id',ids),supabase.from('hotel_promotions').select('hotel_id,label,description,discount_percent').in('hotel_id',ids).eq('is_public',true)]);
if(roomResult.error)throw Error(roomResult.error.message);if(promoResult.error)throw Error(promoResult.error.message);
setRoomsByKey(Object.fromEntries((roomResult.data||[]).map(r=>[`${r.hotel_id}:${r.name}`,r])));
const grouped={};for(const p of promoResult.data||[])(grouped[p.hotel_id]??=[]).push(p);setPromosByHotel(grouped)
}else{setRoomsByKey({});setPromosByHotel({})}
if(!data.length)fail(Error('Aucun tarif disponible pour ces dates. Vérifie : hôtel publié, chambre visible, agence approuvée et saison Excel couvrant toutes les nuits.'))}catch(e){fail(e)}finally{setLoading(false)}}async function booking(row){try{if(guest.trim().length<3)throw Error('Indique le nom du voyageur');await $(supabase.rpc('submit_booking',{p_hotel:row.hotel_id,p_room:row.room_name,p_board:row.board,p_checkin:checkin,p_checkout:checkout,p_guest:guest}));notify('Demande enregistrée : en attente de confirmation manuelle. Aucun paiement débité.')}catch(e){fail(e)}}return <><div className="card searchcard"><h2>Rechercher un hôtel</h2><p>Découvrez les prix calculés pour votre agence, sur les hôtels validés par NATSTAY.</p><form className="formgrid" onSubmit={search}><label>Ville<input value={city} onChange={e=>setCity(e.target.value)} placeholder="Marrakech, Paris…"/></label><label>Arrivée<input type="date" required value={checkin} onChange={e=>setCheckin(e.target.value)}/></label><label>Départ<input type="date" required value={checkout} onChange={e=>setCheckout(e.target.value)}/></label><button className="primary" disabled={loading}><Search size={16}/>{loading?'Recherche…':'Rechercher'}</button></form></div><div className="card"><h3>Résultats ({rows.length} offres)</h3>{rows.length>0&&<label>Nom du voyageur pour la demande<input value={guest} onChange={e=>setGuest(e.target.value)} placeholder="Prénom et nom"/></label>}{rows.map((r,i)=><div key={i} className="offer">{r.cover_url?<img src={r.cover_url} alt=""/>:<div className="offer-img"><Hotel/></div>}<div className="offer-body"><b>{r.hotel_name}</b><small>{r.city} · {r.stars} étoiles</small><span>{roomsByKey[`${r.hotel_id}:${r.room_name}`]?.display_name||r.room_name} · {r.board}</span>
{roomsByKey[`${r.hotel_id}:${r.room_name}`]?.description&&<small>{roomsByKey[`${r.hotel_id}:${r.room_name}`].description}</small>}
{(promosByHotel[r.hotel_id]||[]).length>0&&<small className="search-promo-note">Offres indicatives (non déduites du prix) : {(promosByHotel[r.hotel_id]||[]).map(p=>`${p.label} ${p.discount_percent}%`).join(' · ')}</small>}
</div><div className="offer-price"><strong>{euro(r.total_price)}</strong><small>Séjour total</small><button className="primary" onClick={()=>booking(r)}>Demander</button></div></div>)}{!rows.length&&<p className="muted">Effectue une recherche. Il faut un hôtel publié et des tarifs couvrant toutes les nuits.</p>}</div></>}
function Bookings({profile,route,navigate,notify,fail}){
 const admin=profile.role==='admin';const [rows,setRows]=useState([]),[busy,setBusy]=useState(false);
 async function load(){try{const data=await $(supabase.from('booking_requests').select('id,agency_id,hotel_id,room_name,board,checkin,checkout,guest_name,total_eur,status,room_count,fare_type_v11,confirmation_code_v11,confirmation_source_v11,promotion_label_v13,promotion_review_v13,promotion_request_v13,created_at,hotels(name,city,dmc_id)').order('created_at',{ascending:false}));setRows(data)}catch(e){fail(e)}}
 useEffect(()=>{load()},[]);
 const id=route.split('/')[2],detail=rows.find(r=>r.id===id);
 async function reviewPromo(approved){if(!detail||detail.promotion_review_v13!=='pending')return;setBusy(true);try{await $(supabase.rpc('review_booking_promotion_v13',{p_booking:detail.id,p_approve:approved}));await load();notify(approved?'Promotion validée et montant actualisé':'Promotion refusée')}catch(e){fail(e)}finally{setBusy(false)}}
 async function act(status){if(!detail||detail.status!=='pending')return;setBusy(true);try{await $(supabase.rpc('decide_booking_v11',{p_booking:detail.id,p_decision:status}));await load();notify(status==='confirmed'?'Réservation confirmée : crédit débité et dette fournisseur préparée.':'Réservation refusée : crédit bloqué libéré.');navigate('/bookings')}catch(e){fail(e)}finally{setBusy(false)}}
 return <div className="page-stack"><div className="page-heading">{id&&<button className="back-link" onClick={()=>navigate('/bookings')}><ArrowLeft size={17}/> Retour aux réservations</button>}<span className="eyebrow">SUIVI DES RÉSERVATIONS</span><h2>{detail?`Dossier ${detail.id.slice(0,8).toUpperCase()}`:admin?'Réservations à traiter':profile.role==='dmc'?'Demandes reçues':'Mes réservations'}</h2><p>{detail?'Consultez les informations et validez la décision dans cette fiche.':'Suivez les confirmations et les opérations de crédit liées aux dossiers.'}</p></div>{!id?<div className="page-stack">{admin&&<BillingSettings notify={notify} fail={fail}/>}<div className="entity-list">{rows.map(r=><button className="entity-row" key={r.id} onClick={()=>navigate(`/bookings/${r.id}`)}><span className="entity-avatar"><Hotel size={20}/></span><span className="entity-copy"><b>{r.hotels?.name||'Établissement'} · {r.guest_name}</b><small>{iso(r.checkin)} – {iso(r.checkout)} · {r.room_name} · {r.board}</small></span><b>{euro(r.total_eur)}</b><span className={cn('pill',r.status==='confirmed'&&'active-pill')}>{r.status==='pending'?'En attente':r.status==='confirmed'?'Confirmée':'Refusée'}</span><span className="entity-arrow">Ouvrir ›</span></button>)}{!rows.length&&<div className="card form-card">Aucune réservation à afficher.</div>}</div></div>:!detail?<div className="card">Chargement du dossier…</div>:<div className="settings-grid"><div className="card form-card"><h3><ClipboardList size={20}/> Informations de réservation</h3><div className="detail-line"><span>Référence</span><b>{detail.id}</b></div><div className="detail-line"><span>Établissement</span><b>{detail.hotels?.name} · {detail.hotels?.city}</b></div><div className="detail-line"><span>Voyageur principal</span><b>{detail.guest_name}</b></div><div className="detail-line"><span>Arrivée / départ</span><b>{iso(detail.checkin)} – {iso(detail.checkout)}</b></div><div className="detail-line"><span>Chambre / pension</span><b>{detail.room_name} · {detail.board}</b></div><div className="detail-line"><span>Prix agence</span><b>{euro(detail.total_eur)}</b></div>{detail.promotion_label_v13&&<div className="detail-line"><span>Promotion appliquée</span><b>{detail.promotion_label_v13}</b></div>}{detail.promotion_request_v13&&<div className="detail-line"><span>Promotion demandée</span><b>{detail.promotion_request_v13} · {detail.promotion_review_v13==='pending'?'En attente':detail.promotion_review_v13==='approved'?'Validée':'Refusée'}</b></div>}<div className="detail-line"><span>Statut</span><b>{detail.status==='pending'?'En attente':detail.status==='confirmed'?'Confirmée':'Refusée'}</b></div></div><div className="card form-card"><h3><ShieldCheck size={20}/> Suivi du dossier</h3><p>Lors de la confirmation, NATSTAY transforme le crédit bloqué en débit et calcule le montant dû au fournisseur. Aucun virement n'est effectué par cette action.</p>{((admin&&!detail.hotels?.dmc_id)||(profile.role==='dmc'&&detail.hotels?.dmc_id===profile.dmc_id))&&detail.status==='pending'&&<div className="field-stack">{detail.promotion_review_v13==='pending'&&<><p>Vérifiez les justificatifs avec l’agence avant de valider la promotion.</p><button className="outline-btn" disabled={busy} onClick={()=>reviewPromo(true)}>Valider la promotion</button><button className="outline-btn" disabled={busy} onClick={()=>reviewPromo(false)}>Refuser la promotion</button></>}<button className="primary" disabled={busy||detail.promotion_review_v13==='pending'} onClick={()=>act('confirmed')}>Confirmer la réservation</button><button className="outline-btn" disabled={busy} onClick={()=>act('rejected')}>Refuser et libérer le crédit</button></div>}{detail.status!=='pending'&&<span className={cn('pill',detail.status==='confirmed'&&'active-pill')}>Décision enregistrée</span>}{detail.status==='confirmed'&&<VoucherPanel booking={detail} profile={profile} fail={fail}/>}<div className="detail-line"><span>Type de tarif</span><b>{detail.fare_type_v11==='nonrefundable'?'Non remboursable':'Remboursable'}</b></div><div className="detail-line"><span>Confirmation</span><b>{detail.confirmation_code_v11||'En attente'}</b></div></div></div>}</div>
}

class AppErrorBoundary extends React.Component {
 constructor(props){super(props);this.state={error:null}}
 static getDerivedStateFromError(error){return {error}}
 componentDidCatch(error,details){console.error('NATSTAY rendering error',error,details)}
 render(){return this.state.error?<main className="setup"><h1>NATSTAY Premium</h1><p>Une erreur empêche l'affichage de cette page.</p><pre style={{whiteSpace:'pre-wrap'}}>{this.state.error.message}</pre><p>Ouvre F12 → Console et copie l'erreur pour diagnostic.</p></main>:this.props.children}
}
createRoot(document.getElementById('root')).render(<LanguageProvider><AppErrorBoundary><App/></AppErrorBoundary></LanguageProvider>);
