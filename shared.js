// shared by the connector, the card back section and the scheduler
// Everyone who can be put on a job, first name and surname initial (Sam, 28 Sep 2026:
// "add everyone as operatives to be able to select from rather then just Jack, Jordan,
// Bart, Rob and Bradley. We need to include the first initial of their surname also").
// Plans saved before that day hold the bare first name ("Jack"); crewOf maps either
// spelling to the list entry, and normPlan runs it over every plan as it is read.
// Molly C came off on 29 Sep 2026 (Sam: part time, not needed). Sam, Ash and Jess came off the same day
// (Sam: "remove office staff everywhere, it won't work as I wanted it to"). SAM C CAME BACK on 1 Oct 2026 (Sam: "I
// also need to add me back in as an operative"): he can be put on any job and drives, but his day is never spare
// crew time and never gets a recycling allowance. With nothing on he reads Office. FIELD_CREW is the five.
// ASH K CAME BACK on 6 Oct 2026 (Sam: "I need to add Ash back in as the same logic as me, we are backup but can be
// selected"): pickable on any job, can drive, never spare crew time, never a recycling allowance, Office when free.
var CREW=["Jack C","Jordan I","Bradley H","Rob D","Bart H","Sam C","Ash K"];
function crewOf(n){ var f=String(n||"").trim().split(/\s+/)[0].toLowerCase(); if(!f) return n; for(var i=0;i<CREW.length;i++){ if(CREW[i].split(" ")[0].toLowerCase()===f) return CREW[i]; } return n; }
function normWho(a){ return (a||[]).map(crewOf).filter(function(n,i,x){ return x.indexOf(n)===i; }); }
function normPlan(d){ if(!d||typeof d!=="object") return d;
  // REPAIR (19 Oct 2026): between 18 and 19 Oct the save stamp wrote a name into by and an ISO timestamp into at. A time is
  // HH:MM; anything else in those two keys is the stamp and is dropped so the card reads "Not set" instead of nonsense.
  var hhmm=/^\d{1,2}:\d{2}$/; if(d.at!=null&&!hhmm.test(String(d.at))) delete d.at; if(d.by!=null&&!hhmm.test(String(d.by))) delete d.by;
  // A WORKED-OUT DRIVE STAYS (Sam, 17 Oct 2026: "still not saved it?"). The 28 Sep rule dropped any driveAuto figure on
  // read, in both views, which also dropped Work it out from the postcode the moment the card was reopened. The
  // automatic estimate is still off; a figure somebody asked the map for is theirs.
  if(d.who) d.who=normWho(d.who); if(d.prep&&d.prep.who) d.prep.who=normWho(d.prep.who); if(d.legs&&d.legs.length) d.legs.forEach(function(l){ if(l&&l.who) l.who=normWho(l.who); });
  if(d.prep) repairPrepCells(d.prep);   // cells left at a full day by a time typed later (3 Nov 2026), see repairPrepCells
  if(d.prep&&d.prep.shop&&typeof d.prep.shop==="object"){ var sh={}; Object.keys(d.prep.shop).forEach(function(w){ var n=crewOf(w)||w; if(d.prep.shop[w]) sh[n]=d.prep.shop[w]; }); d.prep.shop=sh; }
  return d; }
// only these three drive the van. the others go along as a second pair of hands.
// the five who do site work and yard recycling; the other four are on the crew for
// the odd job but never get a recycling allowance (Sam, 29 Sep 2026: Jess and Molly
// were showing "Recycling: 7h 45m"). Mirrors CAPACITY_CREW in the CRM's opsCapacity.
var FIELD_CREW=["Jack C","Jordan I","Bradley H","Rob D","Bart H"];
var DRIVERS=["Rob D","Jack C","Bart H"];
// SAM IS BACKUP, NOT ON SHOW (Sam, 1 Oct 2026: "Do not [show] my available time and [the] fact I can [be] a driver. I am
// backup to cover when needed only"). He is never labelled a driver, but a job he drives does not warn "no driver".
var CAN_DRIVE=DRIVERS.concat(["Sam C","Ash K"]); // the crew entries, so a plan's who (normalised) matches
var CONTRACTORS=["MAK Installations","Courier","Other contractor"];
// ── the van and what goes on it ──
// the vans: two Renault Master 3.5 tonne Lutons (DVLA: FX75 BKG 2025, FX73 CWF 2024, revenue weight 3,500 kg).
// Renault quotes the Master Luton box at 4,100 x 2,070 x 2,200 mm inside, 18.7 cubic metres, payload up to about 1,200 kg
// before a tail lift and the crew. planning figures: 18.7 m3 and 1,000 kg.
var VAN_M3=18.7, VAN_KG=1000;
var VEHICLES=[{reg:"FX75 BKG",name:"Renault Master Luton FX75 BKG (2025)"},{reg:"FX73 CWF",name:"Renault Master Luton FX73 CWF (2024)"}];
// Where we hire a van when both of ours are out or one is off the road (Sam, 17 Oct 2026). Picked on the job, so the
// supplier never has to be typed; the vehicle and the reference still are.
var HIRE_SUPPLIERS=["Pye Hire","Marshalls Self Drive"];
// TWO VANS ON ONE JOB (Sam, 6 Oct 2026, CE0212: a three day clearance in both Lutons). A job keeps vehicles, a list, and
// vehicle, the first of them, so everything that read one van still reads one. vansOf is the list either way.
function vansOf(x){ if(!x) return []; if(x.vehicles&&x.vehicles.length) return x.vehicles.slice(); return x.vehicle?[x.vehicle]:[]; }
function setVans(x,list){ x.vehicles=(list||[]).filter(Boolean); x.vehicle=x.vehicles[0]||null; }
// loaded volume (item plus the space around it on the van) and weight per product type.
// figures: removals trade lists and a council reuse dataset; rows marked est are estimates until the crew correct them.
// small parts (arm pads, castors, gas lifts, spares) ride in the cab: 0.01 m3 and 1 kg each, one minute to hand over
// chairs are DOUBLE STACKED figures: 0.40 per swivel chair is Sam's "40 in a Luton", which only works stacked two high;
// loose meeting chairs (tub, cantilever) at 0.40 (about 45 a van, Sam corrected 0.20) and stacking chairs at 0.10 (stacks of five or six) assume the same.
var LOAD=[
  {t:"Swivel chair", prod:30, clean:10, min:3,     re:/swivel|task chair|operator|mesh chair|office chair|executive chair|ergonomic/i, m3:0.40, kg:12},
  {t:"Meeting chair, stacking", prod:10, min:1, re:/stack/i, m3:0.10, kg:8},
  {t:"Meeting chair", prod:10, clean:10, min:2,    re:/meeting chair|tub chair|cantilever(?!\s*(desk|table|bench|legs?|frames?|base))|visitor chair|conference chair|dining chair|breakout chair/i, m3:0.40, kg:10},
  {t:"Stool", prod:10, min:2,            re:/stool/i, m3:0.15, kg:6},
  {t:"Sit-stand desk", prod:60, two:true, min:20,   re:/sit.?stand|height adjust|electric desk|rise/i, m3:0.30, kg:60, built:1.10, w:1600, d:800, est:true},
  {t:"Bench desk position", prod:45, two:true, min:20, re:/bench/i, m3:0.30, kg:30, est:true},
  {t:"Desk", prod:45, two:true, min:15,             re:/desk(?!\s*(screen|divider|mounted|pedestal|drawer))|workstation/i, m3:0.25, kg:35, built:0.90, w:1600, d:800},
  {t:"Meeting table", prod:20, two:true, min:15,    re:/meeting table|boardroom|conference table|table \d{4}/i, m3:1.20, kg:50, w:1800},
  {t:"Folding table", prod:10, min:4,    re:/folding|flip.?top/i, m3:0.15, kg:20},
  {t:"Coffee table", prod:15, min:4,     re:/coffee table|side table|occasional/i, m3:0.30, kg:15},
  {t:"Pedestal", prod:15, min:3,         re:/pedestal|desk drawer|drawer unit|mobile drawer/i, m3:0.25, kg:20},
  {t:"Filing cabinet", prod:15, two:true, min:5,   re:/filing cab|filer/i, m3:0.50, kg:35},
  {t:"Cupboard or tambour", prod:15, two:true, min:8, re:/cupboard|tambour|wardrobe|storage unit|bookcase|shelving/i, m3:0.80, kg:60},
  {t:"Locker", prod:15, two:true, min:5,           re:/locker/i, m3:0.60, kg:40, est:true},
  {t:"Screen divider", prod:10, min:4,   re:/screen|divider|partition/i, m3:0.05, kg:5},
  {t:"Armchair", prod:30, clean:15, min:4,         re:/armchair|arm chair|lounge chair|easy chair/i, m3:0.60, kg:20, est:true},
  {t:"Sofa", prod:60, clean:30, two:true, min:8,             re:/sofa|settee|couch|modular/i, m3:1.80, kg:45, est:true},
  {t:"Booth", prod:60, two:true, min:30,            re:/booth|high.?back/i, m3:3.00, kg:90, est:true},
  {t:"Pod", prod:240, two:true, min:240,              re:/\bpod\b/i, m3:17, kg:400, est:true},
  {t:"Small part", prod:0,        min:1, re:/arm ?pads?|armrest|castors?|gas ?lift|seat pad|back pad|lumbar|headrest|spare|component|bracket|fixing|cable|key|lock|spanner|screws?|bolts?|monitor arm|cpu holder|small part|parcel|box of/i, m3:0.01, kg:1}
];
// prod = production minutes per item start to finish (pick, strip, clean, prep, upholster, assemble); clean = deep clean only, original fabric
// two = needs two operatives to carry safely
// min = handling minutes per item on site for a two person crew (carry in, place, assemble a flat desk); built desks carry in only
// "4 x Desk 1600 (built)" -> {n:4, type, m3, kg}
function matchLoad(line){
  var m=/^(\d+)\s*x\s*(.+)$/i.exec(line.trim()); if(!m) return null;
  var n=parseInt(m[1],10), name=m[2].trim(), row=null;
  for(var i=0;i<LOAD.length;i++){ if(LOAD[i].re.test(name)){ row=LOAD[i]; break; } }
  if(!row) return {n:n,name:name,type:null};
  // SIT-STAND DESKS ARE ALWAYS ASSEMBLED (Sam, 16 Sep 2026). They count at their built size whatever the line says.
  var built=/\bbuilt\b|assembled|made up/i.test(name)||row.t==="Sit-stand desk", each=row.built&&built?row.built:row.m3;
  // THE SIZE ON THE LINE (Sam, 16 Sep 2026: "what about the different sizes?"): the table's figure is for a
  // 1600x800; "1400x800" or "1800 x 900" scales it by width and depth, a bare "1400" by width alone.
  if(row.w){ var wd=/(?<!\d)(\d{3,4})\s*(?:x|\u00d7)\s*[WDH]?(\d{3,4})(?!\d)/i.exec(name), wm=wd||/(?<!\d)(\d{3,4})(?!\d)/i.exec(name);
    if(wm){ var w=parseInt(wm[1],10); if(w>=600&&w<=4000) each=each*w/row.w; if(wd&&row.d){ var dd=parseInt(wd[2],10); if(dd>=400&&dd<=1600) each=each*dd/row.d; } } }
  var hm=row.min||0; if(row.t==="Desk"&&built) hm=6; if(row.t==="Sit-stand desk"&&built) hm=8;
  var cleanOnly=row.clean!=null&&/original fabric|clean only|deep clean|as is|wipe/i.test(name), refurb=/refurb|re-?upholster|new fabric|recover/i.test(name);
  var pm=cleanOnly&&!refurb?row.clean:(row.prod||0);
  return {n:n,name:name,type:row.t,two:!!row.two,built:built,prod:pm*n,cleanOnly:cleanOnly&&!refurb,m3:Math.round(each*n*100)/100,kg:row.kg*n,min:hm*n,est:!!row.est};
}
function loadOf(items){
  var out={m3:0,kg:0,rows:[],unmatched:[]};
  out.min=0; out.prod=0; out.chairM3=0;
  (items||[]).forEach(function(l){ var r=matchLoad(l); if(!r) return; if(!r.type){ out.unmatched.push(l); return; } out.rows.push(r); out.m3+=r.m3; out.kg+=r.kg; out.min+=r.min||0; out.prod+=r.prod||0; if(/chair|stool/i.test(r.type)) out.chairM3+=r.m3; });
  out.m3=Math.round(out.m3*10)/10; out.any=out.rows.length>0||out.unmatched.length>0;
  // guardrail: if any line could not be matched there is no estimate at all. a partial total would mislead.
  out.complete=out.rows.length>0&&out.unmatched.length===0; return out;
}
// plural item names: "6 x Meeting chairs", never "6 x Meeting chair"
var PLURAL_SAME=/^(furniture|equipment|stock|shelving|seating|storage|glass|misc|sundries|waste|scrap|metal|plastic|cardboard|timber)$/i;
function pluralWord(w){ if(!w||PLURAL_SAME.test(w)||/s$/i.test(w)&&!/(ss|us)$/i.test(w)) return w; if(/(s|x|z|ch|sh)$/i.test(w)) return w+"es"; if(/[^aeiou]y$/i.test(w)) return w.slice(0,-1)+"ies"; if(/f$/i.test(w)&&!/(roof|proof|chief|belief)$/i.test(w)) return w.slice(0,-1)+"ves"; if(/fe$/i.test(w)) return w.slice(0,-2)+"ves"; return w+"s"; }
// THE PRODUCT PART ONLY (15 Oct 2026, DWF stop page: "Orangebox Do Mesh Task Chair | Blacks"). A CRM name is
// "Type | Size | Colour | Features"; only the part before the first pipe is a noun to pluralise.
function pluralName(name){ var pipe=String(name).indexOf(" | "); if(pipe>0) return pluralName(name.slice(0,pipe))+name.slice(pipe);
  var m=/^(.*?)(\s*\(.*\))?$/.exec(name), core=m[1], tail=m[2]||""; var parts=core.split(/\s+(or|and|\/|with)\s+/i); if(parts.length>1){ return parts.map(function(p,i){ return i%2?p:pluralName(p); }).join(" ")+tail; } var ws=core.split(/\s+/); var last=ws.length-1; if(/^\d+(mm|cm|m)?$/i.test(ws[last])&&last>0) last--; ws[last]=pluralWord(ws[last]); return ws.join(" ")+tail; }
function qty(n,name){ return n+" x "+(n>1?pluralName(name):name); }
function pluralLine(line){ var m=/^(\d+)\s*x\s+(.+)$/i.exec(String(line).trim()); if(!m) return line; var n=parseInt(m[1],10); return n>1?n+" x "+pluralName(m[2]):line; }
function fmtM3(v){ return v==null?"not set":(Math.round(v*10)/10)+" m\u00b3"; }
function fmtLoad(m3,kg){ if(m3==null) return "not set"; var s=fmtM3(m3)+" of "+VAN_M3; if(kg) s+=", "+Math.round(kg)+" kg of "+VAN_KG; return s; }

// ── reading the card description ──
var HEAD=[
  [/^(site contact|contact details|supplier details|seller contact|contact)$/i,"contact"],
  [/address|their site/i,"where"],
  [/^(items.*|load details|warranty\/job issue|deliver\/collect|additional items.*)$/i,"what"],
  [/^(access.*|logistics|safety.*)$/i,"access"],
  [/^subcontract work and materials$/i,"support"],
  [/^parts$/i,"parts"],
  [/^loan chairs$/i,"loan"],
  [/^collect for recycling/i,"recycle"],
  [/^(job|ref|service|delivery details|clearance details|refurb collection details|buyback drop-off details|delivery info|other items|additional info|standard time)$/i,"skip"]
];
function cleanDesc(txt){
  txt=(txt||"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/\*\*/g,"").replace(/\\_/g,"_").replace(/[\u200c\u200b]/g,"").replace(/\s*\u2014\s*/g,", ").replace(/[ \t]*\u00b7[ \t]*/g,", ").replace(/\u00d7/g,"x").replace(/^\s*_+\s*$/gm,"");
  // the clearance form writes items as {"metal_filing_cabinets":5}: turn that into "5 x Metal filing cabinets"
  txt=txt.replace(/\{[^{}]*:\s*\d+[^{}]*\}/g,function(m){ try{ var o=JSON.parse(m); return Object.keys(o).map(function(k){ var n=k.replace(/_/g," "); return o[k]+" x "+n.charAt(0).toUpperCase()+n.slice(1); }).join("\n"); }catch(e){ return m; } });
  return txt.replace(/\n{3,}/g,"\n\n");
}
function parseDesc(txt){
  txt=cleanDesc(txt);
  var groups={contact:[],where:[],what:[],access:[],notes:[],support:[],parts:[],loan:[],recycle:[]}, cur="notes";
  txt.split("\n").forEach(function(raw){
    var l=raw.replace(/^\s*[-*_,]+\s*/,"").replace(/_+$/,"").trim(); if(!l) return;
    var bare=l.replace(/:$/,"").trim(), hit=null;
    if(bare.length<40 && !/\d/.test(bare)) HEAD.forEach(function(h){ if(!hit && h[0].test(bare)) hit=h[1]; });
    if(hit){ cur=hit==="skip"?(/^(other items|additional info|delivery info)$/i.test(bare)?"notes":cur):hit; if(/:$/.test(l)||hit==="skip"||bare===l) return; }
    if(/:$/.test(l)) return;                                              // a sub-heading with nothing on it
    if(/^(service|mode|method|collection date|ref):/i.test(l)) return;
    if(/sign-off|click here|attach photos|photo evidence|link this order|remove when created|^delivered|^collected|^tracking/i.test(l)) return;
    if(/^([^:]*:)?\s*(n\/a|none|-)\s*$/i.test(l)) return;
    var line=/^(name|phone|mobile number|site contact name|email|number):/i.test(l)?"contact":/^(address|postcode|delivery\/collection address|collection address|delivery address):/i.test(l)?"where":/^(access|floor|parking|stairs|lift|loading|distance|working hours|known hazards|security|rams|ppe|time restrictions|vehicle size|parking permits):/i.test(l)?"access":null;
    groups[line||cur].push(l.replace(/^(address|postcode|collection address|delivery address|delivery\/collection address|site contact name|name|mobile number|phone|number):\s*/i,""));
  });
  return groups;
}

// LOAN CHAIRS RIDE IN THE VAN BUT ARE NOT THE JOB (16 Sep 2026). The CRM writes a "Loan chairs" block on a
// refurb card, one "N x product" line each. They go out with the collection and come back on the return, so
// they belong in the van load on both legs; they never belong in the items, or the workshop would count them.
function loanItemsOf(desc){
  var g=parseDesc(desc||"");
  return (g.loan||[]).map(function(l){return l.replace(/^[,\s]+/,"");}).filter(function(l){return /^\d+\s*x\s*/i.test(l);});
}
// THE CHAIRS COMING BACK (4 Nov 2026, Sam: "why does it say nothing about collecting chairs to come back to us?"). The CRM
// writes a "COLLECT FOR RECYCLING (FOC)" block on a resale delivery card, one "N x type" line each, taken back to base
// free of charge with the delivery. They are not the job's items (nothing is unloaded) and they are not in the load
// going out; they are their own step on the stop page so the operatives bring them back.
function recycleItemsOf(desc){
  var g=parseDesc(desc||"");
  return (g.recycle||[]).map(function(l){return l.replace(/^[,\s]+/,"");}).filter(function(l){return /^\d+\s*x\s*/i.test(l);});
}
// the items on a card: "N x thing" lines from the description and the product checklist
function itemsOf(desc,checks){
  var g=parseDesc(desc||""), items=g.what.filter(function(l){return /^\d+\s*x\s*/i.test(l);});
  (checks||[]).forEach(function(c){ var n=(c.n||"").replace(/\s*-\s*(above showroom|unit \d+|pending).*$/i,"").trim(); if(/^\d+\s*x\s*/i.test(n) && !/photo|label|sign-off/i.test(n) && items.indexOf(n)<0) items.push(n); });
  return items;
}

// the working week is 38 hours 45 minutes Monday to Friday: 7 hours 45 minutes a day
// (8am to 4:30pm with 30 minutes for lunch and a 15 minute break)
var WEEK_MINS=38*60+45, DAY_MINS=WEEK_MINS/5, DAY_H=DAY_MINS/60;
// DOES THE PRODUCTION FIT ITS DAYS? (Sam, 29 Sep 2026: Example Studios, 72h each over 9 days is 8h a day, 15 min over the
// 7h45 day for Jack and Jordan every day. "How do we make it so when they are scheduling it tells them this?")
// mins is the total per person, nd the working days. Empty string when it fits.
function prodFit(mins,nd){ if(mins==null||!nd) return ""; var perDay=mins/nd; if(perDay<=DAY_MINS) return ""; var over=perDay-DAY_MINS, need=Math.ceil(mins/DAY_MINS), fits=Math.floor(nd*DAY_MINS/5)*5;
  return fmt(Math.round(perDay))+" a day over "+nd+(nd===1?" day":" days")+" is "+fmt(Math.round(over))+" over the "+fmt(DAY_MINS)+" day. Make it "+need+" days ("+fmt(Math.round(mins/need/5)*5)+" a day) or "+fmt(fits)+" in all."; }
// THE RECYCLING TARGET (Sam, 14 Sep 2026): "one operative should be processing 100 units a day on average subject
// to how much time they have been on the job". A unit is one item of any kind; some go faster, 100 is the average.
// The target follows the time: 100 for a full day, pro rata for the minutes actually on recycling.
var REC_TARGET_DAY=100;
// PLASTIC SHREDDING (Sam, 14 Sep 2026: "total amount and type of material processed and cages processed"). The
// streams are never mixed: PA6, PA66 and PP with their fillers shred separately, anything else is Other.
var SHRED_MATERIALS=["PA6","PA66","PP","Other"];
function recTarget(mins){ return Math.max(0,Math.round((mins||0)/DAY_MINS*REC_TARGET_DAY)); }
var QUICK=[[15,"15 min"],[30,"30 min"],[60,"1 hour"],[120,"2 hours"],[240,"Half day"],[DAY_MINS,"Full day"]];
var WORKSHOP_LISTS=/Workshop Jobs - (Not Started|In-progress)/;
// NEW JOBS COUNT AS WORKSHOP WHEN THE JOB HAS PRODUCTION (Sam, 17 Sep 2026: the 533E11 card in New Jobs on
// Operations - Planning showed no Production block). A card waiting in New Jobs or Transfer to Job Board has
// not been made yet, so its Production block and badge show there too when its Parts say Production: yes.
var NEW_JOB_LISTS=/^(New Jobs|Transfer to Job Board)$/i;
// THE OPERATIONS TRANSFER LIST CARRIES THE JOB OVERVIEW TOO (Sam, 10/12/2026: "I need to be able to add the job overview in
// this list not just the not started list"). A card there is a job handed to operations, so its back shows the sheet button.
var TRANSFER_LISTS=/^Operations Transfer List$/i;
function isWorkshopList(listName,desc){ var n=String(listName||"").trim(); if(WORKSHOP_LISTS.test(n)||TRANSFER_LISTS.test(n)) return true; return NEW_JOB_LISTS.test(n)&&partsOf(desc||"").production; }
var READY_LIST=/Workshop Jobs - Ready/;
// QC evidence is the card checklist (photos, labels): all items ticked
function qcDone(badges){ return !!(badges&&badges.checkItems>0&&badges.checkItemsChecked>=badges.checkItems); }
// ── one label that says both things (Sam, 14 Sep 2026: "Donation - Delivery... Resale - Courier and Resale - Sub-contractor") ──
// The CRM puts one label on every card, "Work - Movement", spelled exactly as the board spells it. The Scheduler
// reads WORK (what the job is) and MOVEMENT (which way the furniture travels) back out of that name. Courier and
// Sub-contractor say who carries it, so the movement for those follows the work: a resale goes out, a clearance
// comes in, a refurb goes both ways. The older names (two labels, and the board's original single labels) are
// still understood so nothing breaks on a card made before the switch.
var WORK_LABELS=["Resale","Refurb","Clearance","Recycling","Buyback","Donation","Warranty","Job Issue","Stock"];
// A VIEWING ORDER (17 Sep 2026): stock got ready at Forton for a viewing. Production only: no van, no site, no labour,
// and the card's due date IS the production due date, not delivery minus the buffer.
function isViewingLabels(labels){ return labelNames(labels).some(function(n){ return /^stock\s*-\s*viewing$/i.test(n.trim()); }); }
// A SAMPLE CARD (17 Sep 2026): "Resale - Sample", sent from the CRM's Sample to arrange. The label says it is a
// sample, not how it moves, so the movement comes from the card's Parts transport line: "customer collects" is
// Customer Collects; our van, or a courier or contractor firm, is a Delivery (a firm on that line becomes the
// carrier through partsCarrier, exactly as on an ops card). The card is due on the day it must arrive, like an ops
// delivery card, and the CRM prints the ready-by as the working day before: production is due then.
var SAMPLE_READY_DAYS=3; // 3 from 17 Sep 2026 (Sam): samples follow the production buffer
function isSampleLabels(labels){ return labelNames(labels).some(function(n){ return /^resale\s*-\s*sample$/i.test(n.trim()); }); }
function sampleMovement(desc){ var P=partsOf(desc||""); return /^customer\b/i.test(P.transport)?"Customer Collects":"Delivery"; }
// when production is due for a card: a viewing on its date, a sample the working day before, anything else the buffer
function productionDueFor(labels,due){ if(!due) return null; if(isViewingLabels(labels)) return due; if(isSampleLabels(labels)) return workingDaysBefore(due,SAMPLE_READY_DAYS); return productionDue("",due); }
var MOVEMENT_LABELS=["Delivery","Collection","Collect and Return","Customer Delivers","Customer Collects","Customer Delivers and Collects","Site Visit","Labour"];
var OLD_MOVEMENT={"delivery/installation":"Delivery","removal job":"Collection","collect & return":"Collect and Return","customer collecting":"Customer Collects","courier collecting":"Customer Collects","courier collects":"Customer Collects","recycling delivery":"Customer Delivers","new stock delivery":"Customer Delivers","stock delivery":"Customer Delivers","plastic delivery":"Customer Delivers","plastic collection":"Customer Collects" /* the buyer collects from Forton, our operative loads (Sam, 21 Oct 2026); it was a site Collection with a van and travel */,"skip exchange":"Labour","labour":"Labour","warehouse":"Labour","yard":"Labour","warranty/job issue":"Site Visit","donations":"Delivery","charity donation":"Delivery"};
var OLD_WORK={"delivery/installation":"Resale","removal job":"Clearance","collect & return":"Refurb","recycling delivery":"Recycling","new stock delivery":"Buyback","stock delivery":"Buyback","plastic delivery":"Recycling","plastic collection":"Recycling","skip exchange":"Recycling","warranty/job issue":"Warranty","donations":"Donation","charity donation":"Donation"};
// the movement half of a combined label, by the words after the dash
var COMBINED_MOVE={"delivery/installation":"Delivery","delivery":"Delivery","redelivery":"Delivery","customer collects":"Customer Collects","collect & return":"Collect and Return","drop off & return":"Delivery","customer drops off":"Customer Delivers and Collects","on site":"Site Visit","site visit":"Site Visit","we collect":"Collection","collection":"Collection","customer delivers":"Customer Delivers","seller delivers":"Customer Delivers"};
// who carries it: for those the movement follows the work
var CARRIER_MOVE={"Resale":"Delivery","Refurb":"Collect and Return","Clearance":"Collection","Recycling":"Customer Delivers","Buyback":"Collection","Donation":"Delivery","Warranty":"Site Visit","Job Issue":"Site Visit"};
function splitLabel(name){ var i=String(name||"").indexOf(" - "); if(i<0) return null; var w=name.slice(0,i).trim(), m=name.slice(i+3).trim(); if(WORK_LABELS.indexOf(w)<0) return null; return {work:w,move:m}; }
function combinedMovement(name){ var p=splitLabel(name); if(!p) return ""; var k=p.move.toLowerCase(); if(k==="courier"||k==="sub-contractor") return CARRIER_MOVE[p.work]||""; return COMBINED_MOVE[k]||""; }
function combinedWork(name){ var p=splitLabel(name); return p?p.work:""; }
// Courier or Sub-contractor on the label: who the card says is carrying it, "" when it is our crew
function carrierOf(labels){ var n=labelNames(labels); for(var i=0;i<n.length;i++){ var p=splitLabel(n[i]); if(p&&/^(courier|sub-contractor)$/i.test(p.move)) return p.move; } return ""; }
function labelNames(labels){ return (labels||[]).map(function(l){return typeof l==="string"?l:(l&&l.name)||"";}).filter(Boolean); }
// A REFURB THE CUSTOMER DROPS OFF AND WE TAKE BACK (Sam, 14 Nov 2026, Example Workspace B28D12): the label still says
// "Customer Drops Off", so the card read "Customer or courier collecting, so nothing goes on our vehicle" on a job
// with four vans booked to return 210 chairs. The CRM now writes the Parts transport line as "our van returns,
// customer drops off" (or "<firm>, return leg, customer drops off"), and that line makes it a Delivery: production,
// then our van out on the due date.
function isDropOffWeReturn(labels,desc){ if(!labelNames(labels).some(function(x){ return /^refurb\s*-\s*customer drops off$/i.test(x.trim()); })) return false; var t=String(partsOf(desc||"").transport||""); return /\bour van returns\b|\breturn leg\b/i.test(t); }
function movementOf(labels,desc){ if(isSampleLabels(labels)) return sampleMovement(desc); if(isDropOffWeReturn(labels,desc)) return "Delivery"; var n=labelNames(labels); for(var c=0;c<n.length;c++){ var cm=combinedMovement(n[c]); if(cm) return cm; } for(var i=0;i<n.length;i++){ if(MOVEMENT_LABELS.indexOf(n[i])>=0) return n[i]; } for(var k=0;k<n.length;k++){ var m=OLD_MOVEMENT[n[k].toLowerCase()]; if(m) return m; } return ""; }
function workOf(labels){ var n=labelNames(labels); for(var c=0;c<n.length;c++){ var cw=combinedWork(n[c]); if(cw) return cw; } for(var i=0;i<n.length;i++){ if(WORK_LABELS.indexOf(n[i])>=0) return n[i]; } for(var k=0;k<n.length;k++){ var w=OLD_WORK[n[k].toLowerCase()]; if(w) return w; } return ""; }
// our van goes out: the transport movements
function isSiteMove(mv){ return mv==="Delivery"||mv==="Collection"||mv==="Collect and Return"||mv==="Site Visit"; }
// they come to Forton: loading only, no van of ours
function isCollectMove(mv){ return mv==="Customer Collects"||mv==="Customer Delivers and Collects"; }
function isSiteLabels(labels,desc){ return isSiteMove(movementOf(labels,desc)); }
function isCollectLabels(labels,desc){ return isCollectMove(movementOf(labels,desc)); }
// kept for the old callers
var SITE_LABELS={ test:function(name){ return isSiteMove(movementOf([name])); } };
// OPERATIVES BECOME MEMBERS OF THE CARD (Sam, 14 Sep 2026: the crew use the Trello app, where only what is
// native to the card shows, and they want the headshot of whoever is on the job). Whenever a plan is saved the
// CRM's Trello connection is asked to set the card's crew members to the assigned operatives, transport and
// production together. Anyone on the card who is not crew is left alone. Needs the CRM key from the Manager view.
var CRM_MEMBERS_URL="https://coggin-sos-os.base44.app/api/apps/69c930a6240fba922f369aa2/functions/trelloSyncMembers";
var _memberSync={};
// The members follow the stage (Sam, 14 Sep 2026: "why is Bart's headshot showing when he is just for transport
// and it is still in progress?"): in a workshop list the card shows the production operatives, anywhere else the
// transport operatives. The Scheduler re-sends every open, so a card moved to Ready swaps faces on its own.
function syncCardMembers(cardId,plan,crmKey,inWorkshop){
  if(!cardId||!crmKey) return;
  // THE LABOUR LEGS COUNT TOO (Sam, 28 Sep 2026: three sub-contractor clearances showed no members
  // although Rob, Jack and Jordan were on them). When a contractor carries the job the transport
  // operatives are nobody, and the people on it are on the labour leg at Forton.
  var pick=inWorkshop?((plan&&plan.prep&&plan.prep.who)||[]):((plan&&plan.who)||[]).concat(((plan&&plan.legs)||[]).reduce(function(a,L){ return a.concat((L&&L.who)||[]); },[]));
  var names=pick.map(crewOf).filter(function(n,i,a){return CREW.indexOf(n)>=0&&a.indexOf(n)===i;});
  // SAM IS ADDED, NEVER TAKEN OFF (1 Oct 2026): he sits on cards for other reasons, so only the field crew are sent as
  // the names the sync manages. Put on a job, he joins the card; anything else about his membership is his.
  var key=names.slice().sort().join(",");
  if(_memberSync[cardId]===key) return; _memberSync[cardId]=key;
  // the day and the part go with it, so the comment that tags a new member says something useful
  var due=inWorkshop?((plan&&plan.prep&&plan.prep.date)||(plan&&plan.date)||""):((plan&&plan.date)||""), mins=inWorkshop?((plan&&plan.prep&&plan.prep.mins)||0):((plan&&plan.mins)||0);
  try{ fetch(CRM_MEMBERS_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:crmKey,card_id:cardId,names:names,crew:FIELD_CREW,part:inWorkshop?"production":"transport",mins:mins,due:due})}).catch(function(){}); }catch(e){}
}
// "08:00" plus minutes -> "10:25", for a site job's window (28 Sep 2026)
function endOf(at,mins){ var m=/^(\d{1,2}):(\d{2})$/.exec(String(at||"")); if(!m) return ""; var t=parseInt(m[1],10)*60+parseInt(m[2],10)+(mins||0); t=Math.max(0,Math.min(23*60+59,t)); return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0"); }
function fmt(m){ if(m==null) return ""; m=Math.round(m); if(m<60) return m+" min"; var h=Math.floor(m/60), r=m%60; return h+"h"+(r?" "+r+"m":""); }
// THE WORD ON THE FRONT (Sam, 29 Sep 2026: "rename transport to installation as transport is misleading"). The
// minutes are time on site, so the badge names the job: a delivery installs, a clearance collects, a visit is on site.
function siteTag(site){ if(!site) return ""; var mv=typeof site==="string"?site:""; if(mv==="Delivery") return "Install: "; /* "Install", not "Installation" (Sam, 22 Oct 2026) */ if(mv==="Collection"||mv==="Collect and Return") return "Collection: "; if(mv==="Site Visit") return "On site: "; return "Site: "; }
// what the front of the card says, from the saved plan
// THE ROUND ON THE FRONT (Sam, 29 Sep 2026: York said "No travel time" beside Bolton's "Travel 1h 40m return", the same
// round). Travel lives on the round since 29 Sep, so a badge reads the board's round data for this date and driver
// before it falls back to the job's own drive. null when the round has never been opened in the editor.
function roundFor(board,dateIso,who){
  if(!board||!dateIso) return null; var RL=board.roundLegs||{}, RD=board.roundDrive||{};
  for(var i=0;i<(who||[]).length;i++){ var key=dateIso+"|"+who[i], r=RL[key];
    if(r&&r.legs&&r.legs.length&&r.legs.every(function(x){return x!=null;})) return {total:r.legs.reduce(function(a,b){return a+b;},0)};
    if(RD[key]!=null) return {total:RD[key]};
    if(r) return {total:null}; }
  return null; }
// kind: the leading word for a Forton job when it is not goods in and out, e.g. "Facility" (Sam, 22 Oct 2026: facility jobs
// have their own list and the badge said Goods In and Out)
function badgeText(d,site,round,kind){
  d=d||{};
  var who=d.who||[];
  if(d.contractor&&!who.length) return {text:(/courier/i.test(d.contractor)?"Courier: ":"Subcontractor: ")+d.contractor,color:"purple"};
  if(!who.length) return {text:siteTag(site)+"Unassigned",color:"yellow"};
  var missing=[];
  if(site&&!round&&d.drive==null) missing.push("no travel time");
  if(site&&round&&round.total==null) missing.push("no travel on the round");
  if(d.mins==null) missing.push(site?"no site time":"no time");
  if(missing.length) return {text:siteTag(site)+who.join(", ")+": "+missing.join(", "),color:"yellow"};
  var travel=site?(round?"round "+fmt(round.total)+" + ":(d.drive?fmt(d.drive)+" travel + ":"")):"";
  return {text:siteTag(site)+who.join(", ")+": "+travel+fmt(d.mins)+(who.length>1?" each":""),color:"green"};
}

// badge for the production (workshop) part of a workshop-stage card
// ── TWO WORKSHOPS (Sam, 3 Nov 2026, mocks approved: "we have two workshops one is seating and the other is furniture") ──
// A line goes to a workshop by its section: seating is seating, every other real section is furniture. A line with no
// real section (made to order, a loan or sample, a card with no deal) goes by its name, and is "unsorted" when the
// name says nothing, printed on the furniture page with a mark so it is never lost. Sofas, booths and pods are seating.
// Who is on which workshop is chosen PER JOB (Sam: "We are not ready for" a standing roster "yet so I need to be able
// to assign who is on what"): P.shop = { "Jack C": "seating" }. A person with no choice prints on both pages.
var WORKSHOPS=[["seating","Seating"],["furniture","Furniture"]];
var SEATING_WORDS=/\b(chairs?|stools?|sofas?|booths?|pods?|seating|armchairs?)\b/i;
function workshopOf(l){ var s=String((l&&l.section)||"").toLowerCase(), nm=String((l&&l.name)||"")+" "+String((l&&l.label)||""); if(s==="seating") return "seating"; if(s&&["other","loan","sample","refurb"].indexOf(s)<0) return "furniture"; return SEATING_WORDS.test(nm)?"seating":"furniture"; }
function workshopUnsorted(l){ var s=String((l&&l.section)||"").toLowerCase(); return (!s||s==="other")&&!SEATING_WORDS.test(String((l&&l.name)||"")+" "+String((l&&l.label)||"")); }
function workshopsOf(lines){ var seen={}; (lines||[]).forEach(function(l){ seen[workshopOf(l)]=1; }); return WORKSHOPS.map(function(x){ return x[0]; }).filter(function(w){ return seen[w]; }); }
function workshopName(w){ var x=WORKSHOPS.filter(function(p){ return p[0]===w; })[0]; return x?x[1]:""; }
function prepShopOf(P,w){ return (P&&P.shop&&P.shop[w])||""; }
function setPrepShop(P,w,v){ P.shop=P.shop||{}; if(v) P.shop[w]=v; else delete P.shop[w]; tidyPrepShop(P); }
function tidyPrepShop(P){ if(!P||!P.shop) return; Object.keys(P.shop).forEach(function(w){ if((P.who||[]).indexOf(w)<0||!P.shop[w]) delete P.shop[w]; }); if(!Object.keys(P.shop).length) delete P.shop; }
function prepUnplaced(P){ return ((P&&P.who)||[]).filter(function(w){ return !prepShopOf(P,w); }); }
// "Seating: Jack · Furniture: Jordan, Bart", then anyone still to place; blank when nobody has a workshop
function prepShopText(P){ if(!P||!P.shop) return ""; var bits=WORKSHOPS.map(function(x){ var ws=(P.who||[]).filter(function(w){ return prepShopOf(P,w)===x[0]; }); return ws.length?x[1]+": "+ws.map(firstName).join(", "):""; }).filter(Boolean); var un=prepUnplaced(P); if(un.length) bits.push(un.map(firstName).join(", ")+" no workshop"); return bits.join(" \u00b7 "); }
// TIME PER WORKSHOP (Sam, 9 Nov 2026, Example Joinery: "this is a seating and workshop job but does not give me a time
// for each area to edit"). Time stays per person underneath; a workshop's time is set on everyone placed in it. The card
// has no CRM lines, so its "N x name" items are sorted into workshops by name, the same rule a nameless line follows.
var ITEM_QTY=/^\d+\s*x\s*/i;
function itemWorkshopsOf(items){ var seen={}; (items||[]).forEach(function(s){ seen[workshopOf({name:String(s).replace(ITEM_QTY,"")})]=1; }); return WORKSHOPS.map(function(x){ return x[0]; }).filter(function(w){ return seen[w]; }); }
function itemsInWorkshop(items,ws){ return (items||[]).filter(function(s){ return workshopOf({name:String(s).replace(ITEM_QTY,"")})===ws; }); }
function shopWho(P,ws){ return ((P&&P.who)||[]).filter(function(w){ return prepShopOf(P,w)===ws; }); }
// one figure when everyone in the workshop has the same, else each name's; null when nobody there has a time
function shopMins(P,ws){ var ms=shopWho(P,ws).map(function(w){ return minsFor(P,w); }).filter(function(m){ return m!=null; }); if(!ms.length) return null; return ms.every(function(m){ return m===ms[0]; })?ms[0]:null; }
function setShopMins(P,ws,v){ var ws2=shopWho(P,ws); if(!ws2.length) return; if(P.mins==null) P.mins=v; P.each=P.each||{}; ws2.forEach(function(w){ P.each[w]=v; }); tidyEach(P); }
function shopMinsText(P,ws,div){ div=div||1; var ws2=shopWho(P,ws); if(!ws2.length) return "nobody placed"; var one=shopMins(P,ws); var f=function(m){ return m==null?"?":fmt(div>1?Math.round(m/div):m); }; if(one!=null||ws2.every(function(w){ return minsFor(P,w)==null; })) return ws2.map(firstName).join(", ")+" "+(one!=null?f(one):"no time"); return ws2.map(function(w){ return firstName(w)+" "+f(minsFor(P,w)); }).join(", "); }
// the people whose chip prints on a workshop's page: placed there, or not placed anywhere yet
function prepWhoFor(P,ws){ return ((P&&P.who)||[]).filter(function(w){ var s=prepShopOf(P,w); return !s||s===ws; }); }

function prodBadgeText(d,long){
  var p=d&&d.prep; if(!p||!p.date) return {text:"Production: not scheduled",color:"yellow"};
  var who=p.who||[]; var days=p.start&&p.start!==p.date?niceShort(p.start)+" to "+niceShort(p.date):niceShort(p.date);
  var lead=long?"Production "+days+": ":"Production: ";
  if(!who.length) return {text:lead+"unassigned",color:"yellow"};
  if(p.mins==null) return {text:lead+who.join(", ")+", no time",color:"yellow"};
  return {text:lead+who.join(", ")+", "+fmt(p.mins)+(who.length>1?" each":""),color:"blue"};
}
// short badges for the card front: Trello clips badge text at about 30 characters
function frontBadges(d,site,round,kind){
  var who=(d&&d.who)||[], out=[];
  if(d&&d.contractor&&!who.length) return [badgeText(d,site)];
  if(!who.length) return [{text:siteTag(site)+"Unassigned",color:"yellow"}];
  var tag=siteTag(site);
  // one row (Sam, 29 Sep 2026: "why can't travel and installation be on the same row"). Trello clips a badge at about
  // 31 characters, so the front drops the names (the card's members already show them) and uses tight units: "Installation 30m · round 4h35".
  var tight=function(m){ if(m==null) return ""; var h=Math.floor(m/60), r=m%60; return h?(h+"h"+(r?String(r).padStart(2,"0"):"")):(r+"m"); };
  // A FORTON JOB SAYS LABOUR (Sam, 2 Oct 2026: "why is it saying Bradley H no time on this trello card?"). It sat under
  // "Production: Bradley H, 30 min" with no word for which part it was. The tier name now leads, as production's does.
  var word=tag?tag.replace(/: $/,""):(kind||"Goods In and Out")+": "+who.join(", ")+",";
  // "NO TRAVEL" READ AS NONE NEEDED (Sam, 3 Nov 2026, Ecosave 1F5E03: "why is it saying no travel on this card?"). It
  // meant no travel time typed yet and the card not on a round. The badge now says what to do, in the same width.
  var travel=!site?"":(round?(round.total==null?" · add round travel":" · round "+tight(round.total)):(d.drive==null?" · add travel":" · travel "+tight(d.drive)));
  var missing=d.mins==null||(site&&(round?round.total==null:d.drive==null));
  out.push({text:word+(d.mins==null?" no time":" "+tight(d.mins)+(who.length>1?" each":""))+travel,color:missing?"yellow":"green"});
  return out;
}

// production is due this many working days before the delivery date unless
// the card's Production Due Date field says otherwise
var PRODUCTION_BUFFER_DAYS=3; // 3 from 17 Sep 2026 (Sam): production finished, then two full working days in dispatch before delivery
function workingDaysBefore(iso,n){ var d=new Date(iso+"T12:00"); var left=n; while(left>0){ d.setDate(d.getDate()-1); if(d.getDay()!==0&&d.getDay()!==6) left--; } return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function productionDue(readyBy,due){ if(readyBy) return readyBy; if(!due) return null; return workingDaysBefore(due,PRODUCTION_BUFFER_DAYS); }

var MON_SHORT=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], DAY_SHORT=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
// 2nd, 3rd, 11th (Sam, 19 Oct 2026: dates on cards and job sheets read "2nd November", as the emails and PDFs do)
function ordDay(n){ var v=n%100; if(v>=11&&v<=13) return n+"th"; return n+(["th","st","nd","rd"][n%10]||"th"); }
function niceShort(iso){ var d=new Date(iso+"T12:00"); return DAY_SHORT[d.getDay()]+" "+ordDay(d.getDate())+" "+MON_SHORT[d.getMonth()]; }
function todayIso(){ var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

// ── standards: how many operatives a job type needs and how long it should take ──
// crew is the standard crew. base is minutes on site before the items (park, meet the contact, sign off).
// site time per operative = (base + handling minutes for the items) / crew. fixed jobs have mins instead.
// AN EXCHANGE IS AN EXCHANGE whatever it is called. "POPS Exchange" is a skip
// exchange for POPS waste, and the card that prompted this (Sam, 18 Sep 2026:
// "why has this not updated with 1 operative and 15 mins?") was titled that,
// not labelled "Skip exchange", so the old label-only match missed it.
var EXCHANGE_RE=/\b(skip|pops|container|bin)s?\s*exchange\b/i;
var STANDARD=[
  {re:EXCHANGE_RE,                 crew:1, mins:15},   // 15 minutes, one operative (Sam, 18 Sep 2026)
  {re:/^(labour|warehouse|yard) (load|unload)$/i, crew:2, base:15},
  // SOFT: a placeholder, not a measured figure. A plain labour card with no
  // items listed gets an hour because an hour is the usual ask, so anyone
  // planning real work will pass it and there is nothing wrong with that.
  // Never warn against these (Sam, 18 Sep 2026, Example Fit-Out: "what is going
  // on here? Above the estimate: 2h each, estimated 1h").
  {re:/^(labour|warehouse|yard)$/i, crew:2, mins:60, soft:true},
  {re:/customer delivers$/i,       crew:2, mins:60, soft:true},
  {re:/site visit/i,               crew:1, mins:45},
  {re:/customer collects|customer delivers and collects/i, crew:1, base:10},
  {re:/^delivery$/i,               crew:2, base:20},
  {re:/collect and return/i,       crew:2, base:20},
  {re:/^collection$/i,             crew:2, base:30}
];
// label + the job's load -> {crew, mins per operative, why}. null when there is no standard for that label
function standardFor(label,load){
  // label may be a movement, an old board label, or a list of labels
  var mv=Array.isArray(label)?movementOf(label):(MOVEMENT_LABELS.indexOf(label)>=0?label:(movementOf([label])||label));
  // A SKIP EXCHANGE IS A SKIP EXCHANGE, whatever part of the card asks (Sam, 18 Sep 2026: "if a card is labeled
  // skip exchange it should only estimate 1 operative and 15 mins... now 2 operatives and 1 hour"). The labour
  // part used to fall through to the general labour figure.
  if(EXCHANGE_RE.test(String(label))||(Array.isArray(label)&&labelNames(label).some(function(n){return EXCHANGE_RE.test(n);}))) mv="Skip Exchange";
  var st=null; for(var i=0;i<STANDARD.length;i++){ if(STANDARD[i].re.test(mv||"")){ st=STANDARD[i]; break; } }
  if(!st) return null;
  if(st.mins!=null) return {crew:st.crew,mins:st.mins,soft:!!st.soft,why:"A "+String(mv).toLowerCase()+" is a set "+fmt(st.mins)+" for "+st.crew+(st.crew===1?" operative":" operatives")+", whatever is on the card"};
  if(!load||!load.complete) return {crew:st.crew,mins:null,why:"The time comes from the items on the card, so add them first"};
  var crew=st.crew, big=load.m3>12||load.rows.some(function(r){return r.type==="Booth"||r.type==="Pod";});
  var twoHanded=load.rows.some(function(r){return r.two;}), small=load.m3<3&&!twoHanded;
  if(small) crew=1; if(big) crew+=1;
  // BULK LOADING IS FASTER (Sam, 18 Sep 2026: "1 min per chair for bulk loading"). Handling one item at a time
  // into an office is the table's own minutes; loading or unloading a wagon of the same thing, stacked and
  // moved several at a time, is a minute an item from 20 items up. Only the labour parts, never a delivery
  // where every item is carried in and placed.
  var BULK_FROM=20, BULK_EACH=1;
  var items=load.rows.reduce(function(t,r){return t+r.n;},0);
  var labour=/^labour/i.test(String(mv)), bulk=labour&&items>=BULK_FROM;
  var handling=bulk?items*BULK_EACH:load.min;
  var total=st.base+handling, each=Math.ceil(total/crew/5)*5;
  var what=load.rows.map(function(r){return r.n+" "+r.type.toLowerCase()+(r.n>1?"s":"");}).join(", ");
  var unload=/unload/i.test(String(mv));
  var why=labour?(st.base+" minutes to set out and clear away, plus "+handling+" minutes to "+(unload?"unload and put away ":"bring out and load ")+what+(bulk?", at a minute an item in bulk":"")+"."):(st.base+" minutes for parking, the contact and the sign off, plus "+load.min+" minutes to carry in and place "+what+".");
  why+=crew===1?" One operative can manage that alone, so "+Math.max(15,each)+" minutes.":" Shared between "+crew+" operatives that is "+Math.max(15,each)+" minutes each"+(big?". One extra operative because the load is big":(twoHanded?". Two because some items need two to carry":""))+".";
  return {crew:crew,mins:Math.max(15,each),why:why};
}
// allocated against standard: an amber flag when the crew or the time is well over
function aboveStandard(std,who,mins){
  if(!std||std.soft) return null; var out=[];
  if(who&&who.length>std.crew) out.push((who.length)+" operatives, estimated "+std.crew);
  if(std.mins!=null&&mins!=null&&mins>std.mins*1.5) out.push(fmt(mins)+(who.length>1?" each":"")+", estimated "+fmt(std.mins));
  return out.length?out.join("; "):null;
}

// ── production standard: how long the workshop should take on the items ──
// minutes: pull the picking sheet and set up, then per item to bring it from storage to the prep area.
// 3 minutes an item and two on the picking from 17 Sep 2026 (Sam: "Picking is just a case of bringing the chairs
// from storage to the workshop/prep area circa 2/5 mins per item... 3 mins for both, and picking split between two").
var PICK_BASE=15, PICK_EACH=3, PICK_CREW=2;
// the work is the total of the items. more operatives divide it, plus 10 percent handover when they share.
// crew: one operative up to 2 hours of work, two up to 12 hours, three beyond (refurb never needs more than three).
// daysAvail: working days there are to do it in (to the production due date). the crew is the fewest that finish in time, never more than three.
function prodStandardFor(load,crewNow,daysAvail){
  if(!load||!load.complete) return null;
  if(!load.prod) return null;
  // picking: pull the picking sheet and set up, then find and bring each item to the bench
  var items=load.rows.filter(function(r){return r.type!=="Small part";}).reduce(function(t,r){return t+r.n;},0);
  var pick=PICK_BASE+PICK_EACH*items, work=load.prod+pick;
  var eachFor=function(n){ return Math.ceil(work/n*(n>1?1.1:1)/5)*5; };
  var crew, rule;
  if(crewNow&&crewNow>0){ crew=crewNow; rule="the "+crew+" you chose"; }
  else { var avail=daysAvail&&daysAvail>0?daysAvail:1; crew=3; for(var n=PICK_CREW;n<=3;n++){ if(eachFor(n)<=avail*DAY_MINS){ crew=n; break; } } rule=avail+(avail===1?" working day":" working days")+" to do it in, so the fewest that finish in time is "+crew; }
  var each=eachFor(crew), days=Math.max(1,Math.ceil(each/DAY_MINS));
  var what=load.rows.filter(function(r){return r.prod;}).map(function(r){return r.n+" "+r.type.toLowerCase()+(r.n>1?"s":"")+(r.cleanOnly?" (clean only)":"")+" at "+(r.prod/r.n)+" min";}).join(", ");
  var why=fmt(work)+" of work in total. Picking "+fmt(pick)+" ("+PICK_BASE+" min for the picking sheet and set up, "+PICK_EACH+" min an item for "+items+" items, "+PICK_CREW+" on it). Then "+what+". "+rule.charAt(0).toUpperCase()+rule.slice(1)+"."+(crew>1?" Split with 10 percent for handover, that is "+fmt(each)+" each":" "+fmt(each))+(days>1?", so "+days+" days.":".");
  return {work:work,pick:pick,crew:crew,mins:each,days:days,why:why};
}
// SOMEONE BREAKING OFF (Sam, 18 Sep 2026: "an operative might have to break off a job onto something else").
// A part carries one time for everybody; when that is not true, part.each holds the minutes for the people who
// differ, and everything reads the time through here.
function minsFor(part,w){ if(!part) return null; var e=part.each&&part.each[w]; return (e===0||e)?e:(part.mins!=null?part.mins:null); }
// ONE TIME, OR EACH PERSON'S (Sam, 2 Oct 2026: "30 mins for one and 15 for the other"): "30 min each" while everybody
// has the same, "Bradley 30 min, Jordan 15 min" once somebody differs. div turns a total into a day's share.
function eachDiffers(part){ var who=(part&&part.who)||[]; return who.length>1&&part.mins!=null&&who.some(function(w){ return minsFor(part,w)!==part.mins; }); }
function eachText(part,div){ div=div||1; var who=(part&&part.who)||[], f=function(m){ return m==null?"?":fmt(div>1?Math.round(m/div):m); };
  if(eachDiffers(part)) return who.map(function(w){ return w.split(" ")[0]+" "+f(minsFor(part,w)); }).join(", ");
  return part&&part.mins!=null?f(part.mins)+(who.length>1?" each":""):""; }
// set one person's own time; the same as everybody's clears it. Times for people no longer on the part are dropped.
function setEach(part,w,v){ part.each=part.each||{}; if(v==null||v===part.mins) delete part.each[w]; else part.each[w]=v; tidyEach(part); }
function tidyEach(part){ if(!part||!part.each) return; Object.keys(part.each).forEach(function(w){ if((part.who||[]).indexOf(w)<0) delete part.each[w]; }); if(!Object.keys(part.each).length) delete part.each; }
// THE EACH-PERSON BOX (Sam, 2 Oct 2026: "shit UI here", then "I don't like it when things are not symmetrical", take two
// approved). Every row the same height on the same grid: name, hours and minutes, a fixed-width tag for how it
// differs from the main time, and a reset button whose space is kept on every row so nothing shifts. The boxes always
// show the person's time; typing the main time back puts them on it. div shows a several-day production as a day's share.
function eachPersonBox(mk,part,o){ o=o||{}; var div=o.div||1, who=(part&&part.who)||[]; if(who.length<2) return null;
  var tm=function(m){ return m==null?"":fmt(m); }, mainShown=part.mins!=null?Math.round(part.mins/div):null;
  var short=function(m){ var h=Math.floor(m/60), r=m%60; return h?(h+"h"+(r?" "+r+"m":"")):r+"m"; };
  var box=mk("div","eachbox"), head=mk("div","each-h"); head.appendChild(mk("b",null,"Each person")); head.appendChild(mk("span",null,mainShown!=null?"Main time "+tm(mainShown)+(div>1?" a day":""):"No main time yet")); box.appendChild(head);
  who.forEach(function(w){ var own=!!(part.each&&part.each[w]!=null), cur=minsFor(part,w), shown=cur==null?null:Math.round(cur/div);
    var set=function(v){ setEach(part,w,v==null?null:v*div); o.commit(w); };
    var row=mk("div","each-r"); row.appendChild(mk("div","each-n",w));
    var hm=mk("div","each-hm"), h=mk("input"), m=mk("input"); h.type="number"; h.min="0"; h.placeholder="0"; m.type="number"; m.min="0"; m.max="59"; m.step="5"; m.placeholder="0";
    h.setAttribute("aria-label",w+" hours"); m.setAttribute("aria-label",w+" minutes"); h.inputMode=m.inputMode="numeric";
    if(shown!=null){ h.value=String(Math.floor(shown/60)); m.value=String(shown%60); }
    var upd=function(){ if(h.value===""&&m.value==="") return; var v=(parseInt(h.value,10)||0)*60+(parseInt(m.value,10)||0); set(mainShown!=null&&v===mainShown?null:v); }; h.onchange=upd; m.onchange=upd;
    hm.appendChild(h); hm.appendChild(mk("span",null,"h")); hm.appendChild(m); hm.appendChild(mk("span",null,"m")); row.appendChild(hm);
    var d=own&&mainShown!=null&&shown!=null?shown-mainShown:0;
    row.appendChild(mk("span","each-t "+(d>0?"more":d<0?"less":"same"),d>0?"+"+short(d):d<0?"\u2212"+short(-d):(mainShown==null?"\u2013":"Same")));
    var rs=mk("button","each-x"+(own?"":" off"),"\u21ba"); rs.type="button"; rs.title="Back to the main time"; rs.setAttribute("aria-label","Put "+w+" back on the main time"); if(!own){ rs.tabIndex=-1; rs.setAttribute("aria-hidden","true"); } rs.onclick=function(){ set(null); }; row.appendChild(rs);
    box.appendChild(row); });
  box.appendChild(mk("div","each-f","Type a time only for someone on it for less or more. \u21ba puts them back on the main time."));
  return box; }
// what the crew are actually giving a production job, in crew minutes
function plannedProdMins(part){ return ((part&&part.who)||[]).reduce(function(t,w){ var m=prepMinsFor(part,w); return t+(m||0); },0); }
function aboveProdStandard(std,who,mins,start,end){
  if(!std||!who||!who.length||mins==null) return null; var out=[];
  var allocated=mins*who.length, allowed=std.work*(who.length>1?1.1:1);
  if(allocated>allowed*1.5) out.push((who.length>1?fmt(mins)+" each for "+who.length+" is "+fmt(allocated)+" of work":fmt(mins)+" of work")+", estimated "+fmt(std.work));
  if(who.length>3) out.push(who.length+" operatives, never more than three on one job");
  if(start&&end){ var days=0; for(var x=new Date(start+"T12:00"); x.toISOString().slice(0,10)<=end; x.setDate(x.getDate()+1)){ if(x.getDay()!==0&&x.getDay()!==6) days++; } var need=Math.max(1,Math.ceil(mins/DAY_MINS)); if(days>need+1) out.push(days+" days scheduled, "+need+(need===1?" day":" days")+" of work"); }
  return out.length?out.join("; "):null;
}

// working days from a to b inclusive, Monday to Friday
function workDaysBetween(a,b){ if(!a||!b||b<a) return 0; var n=0; for(var x=new Date(a+"T12:00"); x.toISOString().slice(0,10)<=b; x.setDate(x.getDate()+1)){ if(x.getDay()!==0&&x.getDay()!==6) n++; } return n; }

// ── vehicle classes, for advising what a load needs. box volume and typical payload, UK hire trade figures ──
// licence: B = car licence (up to 3.5t), C1 = 7.5t (only drivers who passed before 1997 have it), C = rigid HGV, CE = artic
var VEHICLE_CLASSES=[
  {t:"SWB panel van",    m3:8,  kg:1000,  licence:"B",  note:"small drop, no tail lift"},
  {t:"LWB panel van",    m3:13, kg:1000,  licence:"B",  note:"no tail lift"},
  {t:"3.5 tonne Luton",  m3:VAN_M3, kg:VAN_KG, licence:"B", note:"our vehicles"},
  {t:"7.5 tonne box",    m3:32, kg:2600,  licence:"C1", note:"tail lift; hire with a driver unless someone holds C1"},
  {t:"12 tonne box",     m3:40, kg:6000,  licence:"C",  note:"haulier with driver; check site access and parking"},
  {t:"18 tonne box",     m3:55, kg:9500,  licence:"C", tall:true,  note:"haulier with driver; needs a proper loading bay or wide access"},
  {t:"26 tonne box",     m3:65, kg:15000, licence:"C", tall:true,  note:"haulier with driver; large site access only"},
  {t:"Artic, 13.6 m",    m3:85, kg:26000, licence:"CE", tall:true, note:"haulier; dock or labour access, not for most offices"}
];
// the smallest vehicle that takes a load, for telling a contractor or courier what to send (any licence: it is their driver)
function contractorVehicle(m3,kg,postcode){
  if(m3==null) return null; kg=kg||0; var city=CITY_CENTRE.test(districtOf(postcode||""));
  var ok=VEHICLE_CLASSES.filter(function(v){ return v.licence!=="CE"&&(!city||v.kg<=9500)&&v.m3>=m3&&v.kg>=kg; })[0];
  if(!ok) return {text:"Nothing on one vehicle takes this. Split it over two trips or two vehicles."+(city?" City centre, so nothing over 18 tonne.":"")};
  return {v:ok,text:"Send a "+ok.t+" or bigger: "+ok.m3+" m\u00b3, "+ok.kg.toLocaleString("en-GB")+" kg payload."+(city?" City centre: book the bay and nothing over 18 tonne.":"")};
}
// city centre postcode districts where nothing bigger than an 18 tonne gets to the door and bays must be booked
var CITY_CENTRE=/^(EC\d|WC\d|E1|N1|NW1|SE1|SW1|W1|M[1-4]|B[1-5]|BA1|LS[12]|L[1-3]|BS1|EH[1-3]|G[1-3]|S1|NE1|NG1|CF10|BN1|OX1|CB[12]|YO1)$/i;
function districtOf(pc){ var m=/^\s*([A-Z]{1,2}\d[A-Z\d]?)/i.exec(pc||""); return m?m[1].toUpperCase():""; }
// what a load needs: our Lutons first, then the smallest single wagon, then the smallest pair of common wagons.
// an artic never goes to a site. city centres cap at an 18 tonne and need a parking suspension.
function vehicleAdvice(m3,kg,lutonsOnRoad,opts){
  if(m3==null) return null; kg=kg||0; opts=opts||{};
  var on=lutonsOnRoad==null?2:lutonsOnRoad, city=CITY_CENTRE.test(districtOf(opts.postcode));
  var lutons=Math.max(Math.ceil(m3/VAN_M3),Math.ceil(kg/VAN_KG),1);
  var wagons=VEHICLE_CLASSES.filter(function(v){return v.licence!=="B"&&v.licence!=="CE"&&(!city||v.kg<=9500);});
  var common=wagons.filter(function(v){return /7\.5|18|26/.test(v.t);});
  // three high in a tall box is a RECYCLING or CLEARANCE rule only (Sam, 17 Sep 2026: "we don't stack resale
  // three high"). Resale chairs travel as they are sold, so a tall box buys no extra room unless stackTall is set.
  var chairM3=opts.stackTall?(opts.chairM3||0):0, need=function(v){return v.tall?m3-chairM3*0.25:m3;};
  var single=wagons.filter(function(v){return v.m3>=need(v)&&v.kg>=kg;})[0]||null, pair=null;
  common.forEach(function(a){ common.forEach(function(b){ var needP=(a.tall&&b.tall)?m3-chairM3*0.25:(a.tall||b.tall)?m3-chairM3*0.125:m3; if(a.m3+b.m3>=needP&&a.kg+b.kg>=kg){ if(!pair||a.m3+b.m3<pair.m3) pair=a.m3>=b.m3?{a:a,b:b,m3:a.m3+b.m3}:{a:b,b:a,m3:a.m3+b.m3}; } }); });
  var out={lutons:lutons,fitsOurs:lutons<=on,city:city,hire:single,pair:pair};
  var cityNote=city?" City centre: nothing bigger than an 18 tonne, and book a parking suspension for the bays.":"";
  // fewest vehicles first (Sam, 13 Sep 2026: running several vehicles is expensive)
  if(lutons===1) out.text="One Luton."+cityNote;
  else if(single) out.text="One "+single.t+" ("+single.note+")."+(lutons<=on?" Or our "+lutons+" Lutons in one trip each.":"")+cityNote;
  else if(lutons<=on) out.text="Our "+lutons+" Lutons, one trip each."+cityNote;
  else if(pair) out.text=(pair.a.t===pair.b.t?"Two "+pair.a.t.replace(/box$/,"boxes"):"One "+pair.a.t+" and one "+pair.b.t)+" (haulier with drivers; check site access)."+cityNote;
  else out.text="Nothing takes this in two vehicles: split the collection over days, or tranship from a depot."+cityNote;
  return out;
}

// ── subcontract legs written on the card by the CRM (13 Sep 2026) ──
// "10 seat pads: Deliver to Example Upholstery (PR1 2AB) on 2026-09-15"
// "10 seat pads: Collect from Example Upholstery (PR1 2AB) on 2026-09-22"
// THE PARTS OF A JOB (Sam, 14 Sep 2026: a sub-contractor collects, the customer loads, the truck comes back to
// Forton and our operatives unload it). The CRM writes a Parts block on the card; this reads it back:
//   {production:true/false, site:"clear and load"|"", transport:"Example Haulage, customer loads"|"our van"|..., ours:true/false, labour:"unload at Forton"|""}
function partsOf(desc){
  var g=parseDesc(desc||""), P={production:false,site:"",transport:"",ours:false,labour:"",known:false};
  (g.parts||[]).forEach(function(l){
    var m=/^(production|site|transport|labour|warehouse|yard|goods in and out):\s*(.*)$/i.exec(l.trim()); if(!m) return; P.known=true;   // "Goods in and out" is the name from 2 Oct 2026; older cards say Labour
    var k=m[1].toLowerCase(), v=m[2].trim(), none=/^(no|none)$/i.test(v);
    if(k==="production") P.production=!none;
    else if(k==="site") P.site=none?"":v;
    else if(k==="transport"){ P.transport=none?"":v; P.ours=/^our (van|vehicle)/i.test(v); }
    else if(k==="labour"||k==="warehouse"||k==="yard"||k==="goods in and out") P.labour=none?"":v;
  });
  // "unload in on 2026-09-16; load out on 2026-09-23" is two legs on two days (a contractor refurb)
  P.labourLegs=P.labour?P.labour.split(";").map(function(x){ var m=/^(.*?)(?:\s+on\s+(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}))?\s*$/.exec(x.trim()); /* the card shows dd/mm/yyyy (Sam, 17 Nov 2026); cards written before then hold yyyy-mm-dd */ var dt=m&&m[2]?(m[2].indexOf("/")>0?m[2].slice(6)+"-"+m[2].slice(3,5)+"-"+m[2].slice(0,2):m[2]):null; return m&&m[1]?{where:m[1].trim(),date:dt}:null; }).filter(Boolean):[];
  return P;
}
// the firm named on a transport line: "Example Haulage, customer loads" -> "Example Haulage"; "our van" and "customer ..." -> ""
// a customer drop-off whose Parts block carries a dated goods-in line
function dropOffDay(P){ return !!(P&&/customer (delivers|drops off)/i.test(String(P.transport||""))&&(P.labourLegs||[]).some(function(L){ return L&&L.date; })); }
function partsCarrier(P){ if(!P||!P.transport||P.ours) return ""; if(/^(customer|seller)\b/i.test(P.transport)) return ""; return P.transport.split(",")[0].trim(); }
// No Parts block on the card (made before 14 Sep 2026, or by hand): what the label alone implies for the labour part.
// Labour only when somebody else's vehicle is involved (Sam, 15 Sep 2026): our crew load and unload their own van
// as part of the trip, and a customer collection or delivery is itself the labour.
function impliedParts(labels){
  var wk=workOf(labels), carrier=carrierOf(labels), P={production:false,site:"",transport:"",ours:false,labour:"",labourLegs:[],known:false};
  if(carrier){ P.transport=carrier; if(wk==="Clearance"||wk==="Recycling"||wk==="Buyback") P.labour="unload at Forton"; else if(wk==="Resale"||wk==="Donation") P.labour=carrier==="Courier"?"load the courier":"load the sub-contractor"; else if(wk==="Refurb") P.labour="unload in; load out"; }
  P.labourLegs=P.labour?P.labour.split(";").map(function(x){return {where:x.trim(),date:null};}):[];
  return P;
}
function supportLegs(desc){
  var g=parseDesc(desc||""), out=[];
  (g.support||[]).forEach(function(l){
    var m=/^(?:(.*?):\s*)?(Deliver to|Collect from)\s+(.+?)(?:\s+on\s+(\d{4}-\d{2}-\d{2}))?(?:\s+by\s+(\w+))?(?:,\s*back with us)?\s*$/i.exec(l.trim());
    if(!m) return;
    out.push({type:/deliver/i.test(m[2])?"to_sub":"from_sub",what:(m[1]||"").trim(),where:m[3].trim(),date:m[4]||null,by:(m[5]||"us").toLowerCase()});
  });
  return out;
}

// ── travel: return drive minutes from Forton by postcode area, with a traffic allowance ──
// Moved here from scheduler.html on 17 Sep 2026 so the card fills travel the same way (Sam: "make the card fill
// travel from the postcode"). The postcode in the description wins; the town at the front of the title is the fallback.
var DRIVE={"AB":{"area":"Aberdeen","h":7.17},"AL":{"area":"St Albans","h":5.5},"B":{"area":"Birmingham","h":3.15},"BA":{"area":"Bath","h":5.37},"BB":{"area":"Blackburn","h":0.38},"BD":{"area":"Bradford","h":1.23},"BH":{"area":"Bournemouth","h":6.85},"BL":{"area":"Bolton","h":0.7},"BN":{"area":"Brighton","h":7.38},"BR":{"area":"Bromley","h":6.38},"BS":{"area":"Bristol","h":5.18},"BT":{"area":"Belfast","h":4.35},"CA":{"area":"Carlisle","h":2.27},"CB":{"area":"Cambridge","h":5.13},"CF":{"area":"Cardiff","h":5.15},"CH":{"area":"Chester","h":1.43},"CM":{"area":"Chelmsford","h":6.18},"CO":{"area":"Colchester","h":6.35},"CR":{"area":"Croydon","h":6.37},"CT":{"area":"Canterbury","h":7.47},"CV":{"area":"Coventry","h":3.33},"CW":{"area":"Crewe","h":1.67},"DA":{"area":"Dartford","h":6.47},"DD":{"area":"Dundee","h":5.63},"DE":{"area":"Derby","h":2.57},"DG":{"area":"Dumfries","h":2.85},"DH":{"area":"Durham","h":2.45},"DL":{"area":"Darlington","h":2.07},"DN":{"area":"Doncaster","h":2.17},"DT":{"area":"Dorchester","h":6.8},"DY":{"area":"Dudley","h":3.02},"E":{"area":"East London","h":6.13},"EC":{"area":"London (EC)","h":6.12},"EH":{"area":"Edinburgh","h":4.57},"EN":{"area":"Enfield","h":5.87},"EX":{"area":"Exeter","h":6.85},"FK":{"area":"Falkirk","h":4.82},"FY":{"area":"Blackpool","h":0.42},"G":{"area":"Glasgow","h":4.73},"GL":{"area":"Gloucester","h":4.33},"GU":{"area":"Guildford","h":6.32},"GY":{"area":"Guernsey","h":9.5},"HA":{"area":"Harrow","h":5.82},"HD":{"area":"Huddersfield","h":1.28},"HG":{"area":"Harrogate","h":1.53},"HP":{"area":"Hemel Hempstead","h":5.4},"HR":{"area":"Hereford","h":3.88},"HS":{"area":"Outer Hebrides","h":10.38},"HU":{"area":"Hull","h":3.07},"HX":{"area":"Halifax","h":1.13},"IG":{"area":"Ilford","h":6.15},"IM":{"area":"Isle of Man","h":2.33},"IP":{"area":"Ipswich","h":6.35},"IV":{"area":"Inverness","h":8.03},"JE":{"area":"Jersey","h":10.1},"KA":{"area":"Kilmarnock","h":4.4},"KT":{"area":"Kingston upon Thames","h":6.15},"KW":{"area":"Kirkwall (Orkney)","h":11.08},"KY":{"area":"Kirkcaldy","h":4.92},"L":{"area":"Liverpool","h":1.02},"LA":{"area":"Lancaster","h":0.43},"LD":{"area":"Llandrindod Wells","h":3.58},"LE":{"area":"Leicester","h":3.33},"LL":{"area":"Llandudno","h":1.82},"LN":{"area":"Lincoln","h":3.1},"LS":{"area":"Leeds","h":1.5},"LU":{"area":"Luton","h":5.22},"M":{"area":"Manchester","h":1.02},"ME":{"area":"Medway","h":6.83},"MK":{"area":"Milton Keynes","h":4.67},"ML":{"area":"Motherwell","h":4.47},"N":{"area":"North London","h":5.98},"NE":{"area":"Newcastle upon Tyne","h":2.8},"NG":{"area":"Nottingham","h":2.8},"NN":{"area":"Northampton","h":4.22},"NP":{"area":"Newport","h":4.92},"NR":{"area":"Norwich","h":5.83},"NW":{"area":"North West London","h":6.0},"OL":{"area":"Oldham","h":1.03},"OX":{"area":"Oxford","h":4.92},"PA":{"area":"Paisley","h":4.8},"PE":{"area":"Peterborough","h":4.23},"PH":{"area":"Perth","h":5.55},"PL":{"area":"Plymouth","h":7.73},"PO":{"area":"Portsmouth","h":6.92},"PR":{"area":"Preston","h":0.2},"RG":{"area":"Reading","h":5.67},"RH":{"area":"Redhill","h":6.57},"RM":{"area":"Romford","h":6.22},"S":{"area":"Sheffield","h":1.9},"SA":{"area":"Swansea","h":5.07},"SE":{"area":"South East London","h":6.15},"SG":{"area":"Stevenage","h":5.35},"SK":{"area":"Stockport","h":1.2},"SL":{"area":"Slough","h":5.78},"SM":{"area":"Sutton","h":6.32},"SN":{"area":"Swindon","h":5.12},"SO":{"area":"Southampton","h":6.58},"SP":{"area":"Salisbury","h":6.13},"SR":{"area":"Sunderland","h":2.83},"SS":{"area":"Southend-on-Sea","h":6.7},"ST":{"area":"Stoke-on-Trent","h":1.97},"SW":{"area":"South West London","h":6.08},"SY":{"area":"Shrewsbury","h":2.47},"TA":{"area":"Taunton","h":6.15},"TD":{"area":"Galashiels","h":3.8},"TF":{"area":"Telford","h":2.57},"TN":{"area":"Tonbridge","h":6.97},"TQ":{"area":"Torquay","h":7.4},"TR":{"area":"Truro","h":8.35},"TS":{"area":"Middlesbrough","h":2.45},"TW":{"area":"Twickenham","h":6.07},"UB":{"area":"Uxbridge","h":5.78},"W":{"area":"West London","h":6.03},"WA":{"area":"Warrington","h":1.02},"WC":{"area":"London (WC)","h":6.08},"WD":{"area":"Watford","h":5.63},"WF":{"area":"Wakefield","h":1.62},"WN":{"area":"Wigan","h":0.68},"WR":{"area":"Worcester","h":3.33},"WS":{"area":"Walsall","h":3.03},"WV":{"area":"Wolverhampton","h":2.98},"YO":{"area":"York","h":2.18},"ZE":{"area":"Shetland","h":13.75}};
var TOWN={"Blackpool":"FY","Preston":"PR","Skipton":"BD","Sedbergh":"LA","Nottingham":"NG","West Midlands":"B","Lymm":"WA","Sheffield":"S","Nelson":"BB","London":"EC","Garstang":"PR","Barton":"PR","Lancaster":"LA","Manchester":"M","Liverpool":"L","Leeds":"LS","York":"YO"};
var TRAFFIC=1.2;
function postcodeArea(desc){ var m=/\b([A-Z]{1,2})\d[A-Z\d]?\s*\d[A-Z]{2}\b/i.exec(String(desc||"").replace(/\*\*/g,"")); return m?m[1].toUpperCase():""; }
function driveFor(title,desc){ var area=postcodeArea(desc); if(!area||!DRIVE[area]){ var town=String(title||"").split(" - ")[0].trim(); area=TOWN[town]||""; } return area&&DRIVE[area] ? Math.round(DRIVE[area].h*2*60*TRAFFIC/5)*5 : null; }

// ── THE ESTIMATE IS OFF (Sam, 28 Sep 2026: "remove the estimate and operators required
// logic from the schedule on trello as it is not needed. Same for drive time etc.",
// then "take the van load out too"). Operations pick who, type the time, set the
// vehicle; nothing is suggested. The standards, load and drive tables above stay as
// reference, but every reader gets nothing back, so the estimate boxes, the
// "Above the estimate" banners, the auto-filled minutes, the van load and the
// road time never render. Flip ESTIMATE_ON to bring it all back.
var ESTIMATE_ON=false;
if(!ESTIMATE_ON){
  standardFor=function(){ return null; };
  prodStandardFor=function(){ return null; };
  aboveStandard=function(){ return null; };
  aboveProdStandard=function(){ return null; };
  driveFor=function(){ return null; };
  loadOf=function(){ return {m3:0,kg:0,rows:[],unmatched:[],min:0,prod:0,chairM3:0,any:false,complete:false}; };
}

// IS THE PRODUCTION ON TIME? (Sam, 1 Oct 2026: "is there a way to see when they need to be allocated to the job to
// ensure the job is ready in time?", then "3 day rule on everything", then "add it to the trello card too"). Nothing is
// estimated: due is the 3-day rule or the date set by hand. Once days, people and time are set, the booked finish is
// checked against it; until then the job counts down to its due date, amber at 5 working days or less, red when due
// or past. Used by the Scheduler's production cards and Needs planning list, and the card's Production section.
var PLAN_AHEAD_DAYS=5;
function prodStatusOf(P,due,today,inShop){
  if(!P||!due) return null; var who=P.who||[];
  // STILL IN THE WORKSHOP AFTER ITS DAYS (Sam, 1 Oct 2026, Example HR: "it clearly says it is still in progress and surely
  // it could pick this up"). Booked days gone by and the card not moved on from Not Started or In-progress means the
  // production is not finished, so it is not on track: move its production days on, and it goes back on Needs planning.
  // ...AND ONCE TODAY'S WORKING DAY IS OVER (Sam, 2 Oct 2026, Example Solicitors and Example College at 17:00: "These jobs
  // did not get completed today and will run into Monday"). A card booked to finish today and still in the workshop
  // after 16:30 is not finished either; it said "On track" until the next morning.
  var dayGoneToday=P.date===today&&typeof minsLeftOn==="function"&&minsLeftOn(today)===0;
  if(inShop&&P.date&&(P.date<today||dayGoneToday)){ var pastDue=due<today||(dayGoneToday&&due<=today);
    // the earliest it can carry on: today while the working day lasts, otherwise the next working day
    var carry=today; if(typeof minsLeftOn==="function"&&minsLeftOn(today)===0){ var nx=new Date(today+"T12:00"); do{ nx.setDate(nx.getDate()+1); }while(nx.getDay()===0||nx.getDay()===6); carry=nx.toISOString().slice(0,10); }
    return {cls:pastDue?"late":"soon",text:"Booked to finish "+niceShort(P.date)+" but still in the workshop. Move the production "+(P.mins!=null&&P.mins<=DAY_MINS?"day":"days")+" on to when it will be finished"+(pastDue?", it was due "+niceShort(due):", it is due "+niceShort(due))+".",full:"Booked to finish "+niceShort(P.date)+" but still in the workshop. Move the production "+(P.mins!=null&&P.mins<=DAY_MINS?"day":"days")+" on to when it will be finished"+(pastDue?", it was due "+niceShort(due):", it is due "+niceShort(due))+".",start:carry,need:null,planned:false,unfinished:true}; }
  // START ON THIS DATE TO FINISH ON TIME (Sam, 1 Oct 2026: "It should be telling me start on this date to complete on
  // time for the due date"). The start date comes from the time typed per operative: each full 7h45 of it is a
  // working day, so 18h each needs 3 days and starts 2 working days before it is due; a one-day job starts on its due
  // day. No time typed, no start date. text and full are the same sentence now; full is kept for the Scheduler's calls.
  // A TIME OF 0 IS NO TIME (Sam, 13 Nov 2026: "showing this line before the time is added is not right"). 0 minutes
  // read as a one-day job and gave a start date; it now reads as not set, like a blank.
  var hasMins=P.mins!=null&&P.mins>0;
  var need=hasMins?Math.max(1,Math.ceil(P.mins/DAY_MINS)):null, start=need==null?null:(need>1?workingDaysBefore(due,need-1):due);
  var out=function(cls,text,planned){ return {cls:cls,text:text,full:text,start:start,need:need,planned:!!planned}; };
  if(P.date&&who.length&&hasMins){
    if(P.date>due){ var late=workDaysBetween(due,P.date)-1;
      // WHO IS LATE, when the crew have their own days (19 Oct 2026): "Jordan and Jack finish Fri 30th Oct" rather than
      // the whole crew, because Bradley came off on the Wednesday.
      var lateWho=prepHasSpans(P)?who.filter(function(w){ var ds=prepDaysFor(P,w); return ds.length&&ds[ds.length-1]>due; }):[];
      if(lateWho.length&&lateWho.length<who.length){ var byDay={}; lateWho.forEach(function(w){ var ds=prepDaysFor(P,w), k=ds[ds.length-1]; (byDay[k]=byDay[k]||[]).push(w); });
        var bits=Object.keys(byDay).sort().reverse().map(function(k,i){ return nameList(byDay[k])+(i===0?(byDay[k].length===1?" finishes ":" finish "):" ")+niceShort(k); });
        return out("late","Due "+niceShort(due)+". "+bits.join(", ")+", "+late+(late===1?" working day":" working days")+" late.",true); }
      return out("late","Due "+niceShort(due)+". Booked to finish "+niceShort(P.date)+", "+late+(late===1?" working day":" working days")+" late.",true); }
    return out("ok","Due "+niceShort(due)+". On track, booked to finish "+niceShort(P.date)+".",true); }
  var missing=!P.date?(need===1?"no production day":"no production days"):!who.length?"no operatives":"no time";
  if(!start){
    if(due<today) return out("late","Due "+niceShort(due)+", now past. Not planned: "+missing+".");
    var tm0=new Date(today+"T12:00"); tm0.setDate(tm0.getDate()+1); var n0=workDaysBetween(tm0.toISOString().slice(0,10),due);
    return out(due===today?"late":n0<=PLAN_AHEAD_DAYS?"soon":"","Due "+niceShort(due)+". Set the time to see when to start.");
  }
  var lead="Start on "+niceShort(start)+" to finish by the "+niceShort(due)+" due date. ";
  if(start<today) return out("late",lead+"That date has passed. Not planned: "+missing+".");
  if(start===today) return out("late",lead+"That is today. Not planned: "+missing+".");
  var tm=new Date(today+"T12:00"); tm.setDate(tm.getDate()+1); var n=workDaysBetween(tm.toISOString().slice(0,10),start);
  if(n<=PLAN_AHEAD_DAYS) return out("soon",lead+(n===1?"That is tomorrow.":"That is in "+n+" working days.")+" Plan it: "+missing+".");
  return out("",lead+"Plan it by "+niceShort(workingDaysBefore(start,PLAN_AHEAD_DAYS))+".");
}

// WHAT IS LEFT OF TODAY (Sam, 1 Oct 2026, at 18:47: "we need to factor in the time of day as this is misleading for
// today"). The working day is 8:00 to 16:30 with 45 minutes of breaks; the time left is that share of 7h45. Before 8:00
// it is the whole day, after 16:30 none. Any other day gives null: the whole day stands.
function minsLeftOn(k){ var n=new Date(), t=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0"); if(k!==t) return null;
  var now=n.getHours()*60+n.getMinutes(), S=8*60, E=16*60+30; if(now<=S) return DAY_MINS; if(now>=E) return 0; return Math.round((E-now)*DAY_MINS/(E-S)); }

// TIME PER DAY ON A MULTI-DAY PRODUCTION (Sam, 1 Oct 2026, Example Studios: he set Full day meaning every day, and it
// was read as 7h45 in total over 11 days, 42 minutes a day). On more than one day the time is set per operative PER DAY;
// perDay is kept with the plan and mins (the total everything else reads) is perDay times the working days, kept in
// step when the days change. One-day production is unchanged: mins is the day's time.
function prepDayCount(P){ if(!P||!P.date) return 0; var a=P.start&&P.start<P.date?P.start:P.date, n=0; for(var x=new Date(a+"T12:00"); x.toISOString().slice(0,10)<=P.date; x.setDate(x.getDate()+1)){ if(x.getDay()!==0&&x.getDay()!==6) n++; } return n; }
function prepPerDay(P){ var n=prepDayCount(P); if(n<=1) return P.mins; return P.perDay!=null?P.perDay:(P.mins!=null?Math.round(P.mins/n):null); }
// CELLS FOLLOW THE TIME (Sam, 3 Nov 2026, Example Tech Ltd: the card said 2 hours each, the day read Jordan 7h 45m).
// Adding a person before any time is typed fills their cells at a full day, and the first typed time used to leave
// them there: the block said 2h, the day sheet and the card header summed the cells. With no figure yet the cells
// are at DAY_MINS, so that is what they are rescaled from.
function setPrepPerDay(P,v){ var n=prepDayCount(P); var was=prepPerDay(P); if(n<=1){ P.mins=v; P.perDay=null; } else { P.perDay=v; P.mins=v==null?null:v*n; } if(P.grid&&v!=null) rescalePrepGrid(P,was!=null?was:DAY_MINS,v); }
// THE PRODUCTION DAY GRID (Sam, 21 Oct 2026: "the operative can be on and off days with ranging times", mock approved).
// P.grid = { "Jack C": { "2026-10-20": 465, "2026-10-22": 225 } }: one cell per person per day, minutes that day, no
// key means off. Full is the block's per-day figure, AM is 3h 45m, PM is 4h, anything else is typed. The grid is the
// one source for who is in the workshop on a day: the capacity strip, each person's free time, the tally, the day
// sheet and the card back all read cells. A plan saved before the grid existed (whole window, or the per-person spans
// of 19 Oct) is turned into cells the first time it is read, so nothing already planned moves.
var AM_MINS=225, PM_MINS=240;
// LEAVE WINS (Sam, 21 Oct 2026, Ecosave: Jordan drawn Full on Thu 22 and Tue 27 while on leave). Each page sets this to
// its own leave check; a leave day is off whatever the grid holds, is never filled, and cannot be clicked on.
var PREP_OFF=function(w,k){ return false; };
// a leave card runs from its start to its due date: every day between counts (a 26 to 27 Oct card was 27 Oct only)
// PART OF A DAY OFF (Sam, 22 Oct 2026, Jordan: "he is working 8am till 11am, has to leave site for a personal appointment
// from 11am till 14:00 and will be back"). A leave card whose title carries a time window, "Jordan - Leave (11:00-14:00)"
// or "(11am-2pm)", is away for those hours only: not off, the hours come off the day, and the grid keeps the day on.
function leaveWindow(name){ var m=/\((\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|\u2013)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\)/i.exec(String(name||"")); if(!m) return null;
  var toM=function(hh,mm,ap){ var H=+hh, M=+(mm||0); if(ap){ ap=ap.toLowerCase(); if(ap==="pm"&&H<12) H+=12; if(ap==="am"&&H===12) H=0; } return H*60+M; };
  var apA=m[3]||(m[6]&&+m[1]>+m[4]?"am":m[6]), apB=m[6]||m[3];   // "11-2pm": the first takes am when it is the bigger number
  var a=toM(m[1],m[2],apA), b=toM(m[4],m[5],apB); if(!m[3]&&!m[6]&&b<=a&&+m[4]<12) b+=720; if(b<=a) return null;
  var t=function(x){ return (x/60<10?"0":"")+Math.floor(x/60)+":"+(x%60<10?"0":"")+(x%60); }; return {from:t(a),to:t(b),mins:b-a}; }
function leaveDays(start,due){ var out=[]; if(!due) return out; var a=start&&start<due?start:due; for(var x=new Date(a+"T12:00"); x.toISOString().slice(0,10)<=due; x.setDate(x.getDate()+1)) out.push(x.toISOString().slice(0,10)); return out; }
function prepDayList(P){ if(!P||!P.date) return []; var a=P.start&&P.start<P.date?P.start:P.date, out=[]; for(var x=new Date(a+"T12:00"); x.toISOString().slice(0,10)<=P.date; x.setDate(x.getDate()+1)){ if(x.getDay()!==0&&x.getDay()!==6) out.push(x.toISOString().slice(0,10)); } return out; }
function prepSpanFor(P,w){ var r=P&&P.days&&P.days[w]; return r&&(r.from||r.to)?r:null; }
// per-day minutes for a person before the grid: their own time (each holds a total over the window) or the block's
function prepLegacyPerDay(P,w){ var e=P&&P.each&&P.each[w]; var n=prepDayCount(P)||1; if(e===0||e) return n>1?Math.round(e/n):e; return prepPerDay(P); }
function prepGrid(P){ if(!P) return {}; if(P.grid&&typeof P.grid==="object") return P.grid;
  var g={}; var all=prepDayList(P); var who=P.who||[];
  who.forEach(function(w){ var r=prepSpanFor(P,w), pd=prepLegacyPerDay(P,w); if(pd==null) pd=DAY_MINS; g[w]={}; all.forEach(function(k){ if(PREP_OFF(w,k)) return; if(r&&((r.from&&k<r.from)||(r.to&&k>r.to))) return; g[w][k]=pd; }); });
  if(who.length&&all.length) P.grid=g;
  return g; }
function prepCell(P,w,k){ if(PREP_OFF(w,k)) return 0; var g=prepGrid(P); var v=g[w]&&g[w][k]; return v>0?v:0; }
function prepDaysFor(P,w){ var g=prepGrid(P); return Object.keys(g[w]||{}).filter(function(k){ return prepCell(P,w,k)>0; }).sort(); }
function prepOn(P,w,k){ return prepCell(P,w,k)>0; }
function prepWhoOn(P,k){ return ((P&&P.who)||[]).filter(function(w){ return prepOn(P,w,k); }); }
function prepDayCountFor(P,w){ return prepDaysFor(P,w).length; }
// a person's minutes on a day; without a day, their average day (what the old callers meant by "per day")
function prepPerDayFor(P,w,k){ if(k) return prepCell(P,w,k); var ds=prepDaysFor(P,w); if(!ds.length) return prepPerDay(P); return Math.round(ds.reduce(function(t,d){ return t+prepCell(P,w,d); },0)/ds.length); }
function prepMinsFor(P,w){ if(!P) return null; var ds=prepDaysFor(P,w); if(!ds.length) return 0; return ds.reduce(function(t,d){ return t+prepCell(P,w,d); },0); }
// true when anyone's row differs from every day at the block's figure, which is when the card lists people separately
function prepHasSpans(P){ if(!P||!(P.who||[]).length) return false; var all=prepDayList(P), pd=prepPerDay(P); return (P.who||[]).some(function(w){ var ds=prepDaysFor(P,w); return ds.length!==all.length||ds.some(function(k){ return prepCell(P,w,k)!==pd; }); }); }
function prepSpanText(P,w){ var ds=prepDaysFor(P,w); if(!ds.length) return "no days"; var n=ds.length, mins=prepMinsFor(P,w); return (n===1?niceShort(ds[0]):niceShort(ds[0])+" to "+niceShort(ds[n-1]))+", "+n+(n===1?" day":" days")+(mins?", "+fmt(mins):""); }
// cells: set one, cycle one, fill a row, clear a row; the window follows the cells
function setPrepCell(P,w,k,mins){ if(PREP_OFF(w,k)) return; var g=prepGrid(P); g[w]=g[w]||{}; g[w][k]=mins>0?Math.min(DAY_MINS,Math.round(mins)):0; P.grid=g; if((P.who||[]).indexOf(w)<0){ P.who=(P.who||[]).concat([w]); } stretchPrepWindow(P); }
function cyclePrepCell(P,w,k){ var v=prepCell(P,w,k), pd=prepPerDay(P)||DAY_MINS; var next=v===0?pd:v===pd?AM_MINS:v===AM_MINS?PM_MINS:0; setPrepCell(P,w,k,next); return next; }
function fillPrepRow(P,w){ var pd=prepPerDay(P)||DAY_MINS; prepDayList(P).forEach(function(k){ setPrepCell(P,w,k,pd); }); }
function clearPrepRow(P,w){ var g=prepGrid(P); delete g[w]; P.grid=g; P.who=(P.who||[]).filter(function(x){ return x!==w; }); stretchPrepWindow(P); }
// the block's per-day figure changed: cells that sat at the old figure follow it, typed ones stay
function rescalePrepGrid(P,oldPd,newPd){ if(!P||!P.grid||oldPd==null||newPd==null) return; Object.keys(P.grid).forEach(function(w){ Object.keys(P.grid[w]).forEach(function(k){ if(P.grid[w][k]===oldPd) P.grid[w][k]=newPd; }); }); }
// A PLAN SAVED WITH THE GAP ABOVE (cells at a full day, a smaller time on the block or the person) is put right as it is
// read, in every view: a cell still at DAY_MINS takes the person's own day figure. Returns true when anything moved.
function repairPrepCells(P){ if(!P||!P.grid||(P.mins==null&&P.perDay==null)) return false; var n=prepDayCount(P)||1, pd=prepPerDay(P), moved=false;
  Object.keys(P.grid).forEach(function(w){ var row=P.grid[w]; if(!row) return; var own=P.each&&P.each[w]!=null?Math.round(P.each[w]/n):pd; if(own==null||own===DAY_MINS) return;
    Object.keys(row).forEach(function(k){ if(row[k]===DAY_MINS){ row[k]=own; moved=true; } }); });
  return moved; }
// one person's own figure changed in the each-person box: their cells take it, a day each
function setPrepEachCells(P,w,div){ if(!P||!P.grid||!w) return; var v=minsFor(P,w); if(v==null) return; var day=Math.round(v/(div||1)); prepDaysFor(P,w).forEach(function(k){ setPrepCell(P,w,k,day); }); }
// the window dates changed: new days come on at the block's figure for everyone, days outside the window go
function fitPrepGrid(P){ if(!P||!P.grid) return; var all=prepDayList(P), pd=prepPerDay(P)||DAY_MINS; Object.keys(P.grid).forEach(function(w){ var row=P.grid[w]; Object.keys(row).forEach(function(k){ if(all.indexOf(k)<0) delete row[k]; }); all.forEach(function(k){ if(row[k]===undefined&&!PREP_OFF(w,k)) row[k]=pd; }); }); }
function stretchPrepWindow(P){ if(!P||!P.grid) return; var days=[]; Object.keys(P.grid).forEach(function(w){ days=days.concat(Object.keys(P.grid[w]).filter(function(k){ return P.grid[w][k]>0; })); }); if(!days.length) return; days.sort(); if(!P.start||days[0]<P.start) P.start=days[0]; if(!P.date||days[days.length-1]>P.date) P.date=days[days.length-1]; if(P.start>P.date) P.start=P.date; delete P.days; }
// THE GRID ON SCREEN, one drawing for the Scheduler editor and the card back. Click cycles Full, AM, PM, off; double
// click types hours (editor only); toggle mode (the card back) flips a day on or off at the block's figure.
function parseDurText(t){ t=String(t||"").trim().toLowerCase(); if(!t) return 0; var m; if((m=t.match(/^(\d+):(\d{1,2})$/))) return +m[1]*60+ +m[2]; if((m=t.match(/^(\d+(?:\.\d+)?)\s*h(?:ours?)?\s*(\d+)?\s*m?/))) return Math.round(+m[1]*60+(+m[2]||0)); if((m=t.match(/^(\d+)\s*m/))) return +m[1]; if((m=t.match(/^(\d+(?:\.\d+)?)$/))) return +m[1]<=12?Math.round(+m[1]*60):Math.round(+m[1]); return null; }
function prepCellState(P,w,k){ var v=prepCell(P,w,k), pd=prepPerDay(P)||DAY_MINS; return v===0?"off":v===pd?"full":v===AM_MINS?"am":v===PM_MINS?"pm":"typed"; }
// BY WEEK ON THE CARD (Sam, 21 Oct 2026, "also?" with the grid cut off at the right of the card back): the card is too
// narrow for nine days in a row, and a hidden scrollbar made it look clipped. byWeek draws one table per week.
function renderPrepGrid(P,o){ o=o||{}; var all=prepDayList(P);
  // ONE ROW PER PERSON ACROSS THE WEEKS (Sam, 21 Oct 2026, card back mock approved): the weeks sit side by side in one
  // table with a gap between them and the total at the end of the row, so three people are three rows, not six.
  if(o.inline&&all.length>5){ var wks=[], cur=[]; all.forEach(function(k){ if(cur.length&&new Date(k+"T12:00").getDay()===1){ wks.push(cur); cur=[]; } cur.push(k); }); if(cur.length) wks.push(cur);
    var DNi=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], ti=document.createElement("table"); ti.className="dgrid compact"; var hri=ti.insertRow(); hri.appendChild(document.createElement("th"));
    wks.forEach(function(wk,wi){ if(wi){ var gth=document.createElement("th"); gth.className="gap"; hri.appendChild(gth); } wk.forEach(function(k){ var th=document.createElement("th"); var d=new Date(k+"T12:00"); th.textContent=DNi[d.getDay()]+" "+d.getDate(); hri.appendChild(th); }); }); hri.appendChild(document.createElement("th"));
    (P.who||[]).forEach(function(w){ var r=ti.insertRow(); var nm=r.insertCell(); nm.className="nm"; nm.textContent=firstName(w); nm.title=w;
      wks.forEach(function(wk,wi){ if(wi){ var g=r.insertCell(); g.className="gap"; } var sub=renderPrepGrid(P,Object.assign({},o,{inline:false,byWeek:false,only:wk,totals:false,rowOnly:w})); Array.prototype.slice.call(sub.rows[1].cells,1).forEach(function(c){ r.appendChild(c); }); });
      var tc=r.insertCell(); tc.className="tot"; var n=prepDayCountFor(P,w), m=prepMinsFor(P,w); tc.textContent=n?n+(n===1?" day":" days")+", "+fmt(m):"no days"; });
    return ti; }
  if(o.byWeek&&all.length>5){ var box=document.createElement("div"); box.className="dgridweeks"; var wk=[]; all.forEach(function(k){ if(wk.length&&new Date(k+"T12:00").getDay()===1){ box.appendChild(renderPrepGrid(P,Object.assign({},o,{byWeek:false,only:wk,totals:false}))); wk=[]; } wk.push(k); }); if(wk.length) box.appendChild(renderPrepGrid(P,Object.assign({},o,{byWeek:false,only:wk,totals:false})));
    // the totals once, under the weeks (Sam, 21 Oct 2026, "what is this shit?": a totals column on every week table ran off the card)
    var tl=document.createElement("div"); tl.className="dgridtot"; tl.textContent=(P.who||[]).map(function(w){ var n=prepDayCountFor(P,w), m=prepMinsFor(P,w); return firstName(w)+" "+(n?n+(n===1?" day":" days")+", "+fmt(m):"no days"); }).join(" \u00b7 "); box.appendChild(tl); return box; }
  var days=o.only||all, who=o.rowOnly?[o.rowOnly]:(P.who||[]), DN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var t=document.createElement("table"); t.className="dgrid"; var hr=t.insertRow(); hr.appendChild(document.createElement("th"));
  days.forEach(function(k){ var th=document.createElement("th"); var d=new Date(k+"T12:00"); th.textContent=DN[d.getDay()]+" "+d.getDate(); th.setAttribute("scope","col"); hr.appendChild(th); }); if(o.totals!==false) hr.appendChild(document.createElement("th"));
  who.forEach(function(w){ var r=t.insertRow(); var nm=r.insertCell(); nm.className="nm"; nm.textContent=firstName(w); nm.title=w;
    days.forEach(function(k){ var c=r.insertCell(); var v=prepCell(P,w,k), st=prepCellState(P,w,k); c.className="c "+st; c.textContent=st==="off"?"":st==="full"?"Full":st==="am"?"AM":st==="pm"?"PM":fmt(v); var nice=niceShort(k);   // niceShort already carries the weekday
      if(PREP_OFF(w,k)){ c.className="c onleave"; c.textContent="Off"; c.title=firstName(w)+" is off on "+nice; return; }
      if(!o.editable){ c.title=firstName(w)+", "+nice+": "+(v?fmt(v):"off"); return; }
      c.setAttribute("role","button"); c.tabIndex=0; c.setAttribute("aria-label",firstName(w)+", "+nice+": "+(v?fmt(v):"off")+(o.toggle?". Click to turn "+(v?"off":"on"):". Click for the next state, double click to type hours"));
      var fire=function(){ if(o.toggle) setPrepCell(P,w,k,v?0:(prepPerDay(P)||DAY_MINS)); else cyclePrepCell(P,w,k); if(o.onChange) o.onChange(); };
      c.onclick=function(e){ e.stopPropagation(); if(c._typing) return; fire(); };
      c.onkeydown=function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); fire(); } };
      if(!o.toggle) c.ondblclick=function(e){ e.preventDefault(); e.stopPropagation(); if(c._typing) return; c._typing=true; var inp=document.createElement("input"); inp.type="text"; inp.className="hrs"; inp.value=v?fmt(v):""; inp.placeholder="3h 30m"; inp.setAttribute("aria-label","Hours for "+firstName(w)+" on "+nice); c.textContent=""; c.className="c typing"; c.appendChild(inp); inp.focus(); inp.select();
        var done=function(){ var m=parseDurText(inp.value); if(m!=null) setPrepCell(P,w,k,m); if(o.onChange) o.onChange(); }; inp.onblur=done; inp.onkeydown=function(ev){ ev.stopPropagation(); if(ev.key==="Enter") inp.blur(); if(ev.key==="Escape"){ inp.onblur=null; if(o.onChange) o.onChange(); } }; }; });
    if(o.totals===false) return; var tc=r.insertCell(); tc.className="tot"; var n=prepDayCountFor(P,w), m=prepMinsFor(P,w); tc.textContent=n?n+(n===1?" day":" days")+", "+fmt(m):"no days"; });
  return t; }
var PREP_GRID_CSS=".dgrid{border-collapse:separate;border-spacing:3px 3px;font-size:12px;margin:4px 0 2px -3px}.dgrid th{font-weight:600;color:#64748b;padding:0 2px 2px;white-space:nowrap;text-align:center;font-size:11px}.dgrid td.nm{font-weight:600;white-space:nowrap;padding:0 8px 0 0;font-size:13px}.dgrid td.c{min-width:46px;height:28px;text-align:center;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#64748b;user-select:none;padding:0 4px;white-space:nowrap}.dgrid td.c[role=button]{cursor:pointer}.dgrid td.c[role=button]:focus-visible{outline:2px solid #0c66e4;outline-offset:1px}.dgrid td.c.full{background:#1D3058;color:#fff;border-color:#1D3058}.dgrid td.c.am,.dgrid td.c.pm{background:#dbe7ff;color:#1D3058;border-color:#9ab3e8}.dgrid td.c.typed{background:#fff3d6;color:#7a4b00;border-color:#e4b96a}.dgrid td.c.off{background:#f1f5f9;border-color:#e2e8f0}.dgrid td.c.onleave{background:repeating-linear-gradient(135deg,#f1f5f9 0 4px,#e2e8f0 4px 8px);color:#94a3b8;border-color:#e2e8f0;cursor:default}.dgrid td.c.typing{padding:0}.dgrid td.c input.hrs{width:60px;height:24px;border:1px solid #0c66e4;border-radius:5px;font-size:12px;text-align:center;padding:0 2px}.dgrid td.tot{color:#64748b;white-space:nowrap;padding-left:6px;font-size:12px;border:0;background:none}.dgrid td,.dgrid th{border-bottom:0;vertical-align:middle}.dgrid .key{color:#64748b;font-size:11px}.dgrid.compact td.c{min-width:36px;height:26px;font-size:11px;padding:0 2px}.dgrid.compact th{font-size:10px}.dgrid th.gap,.dgrid td.gap{width:10px;min-width:10px;border:0;background:none;padding:0}.dgrid.compact td.tot{padding-left:10px}.dgridweeks{display:flex;flex-wrap:wrap;gap:4px 22px;align-items:flex-start}.dgridweeks .dgrid+.dgrid{margin-top:0}.dgridweeks .dgridtot{flex-basis:100%}.dgridweeks .dgrid td.c{min-width:40px;height:26px}.dgridtot{color:#64748b;font-size:12px;margin:4px 0 0}";
function firstName(w){ return String(w||"").split(" ")[0]; }
function nameList(a){ a=(a||[]).map(firstName); return a.length<=1?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }
function syncPrepTotal(P){ if(P&&P.perDay!=null&&P.date){ var n=prepDayCount(P); if(n>1) P.mins=P.perDay*n; else { P.mins=P.perDay; P.perDay=null; } } }

// WHO IS COMING TO FORTON, AND WHEN (Sam, 2 Oct 2026: "I need to be able to add collection and drop-off times for
// incoming", then "what about waste collections and exchanges", "window for waste, two times for delivers and
// collects"). A job where somebody else turns up at Forton carries the time they are expected, so the labour is
// there for them. Saved on the plan as from (and by for a waste carrier's window, collectAt for the collection half
// of a deliver-and-collect). Read the same way by the Scheduler, the card and the day sheet.
function arrivalKind(labels,title,desc){
  var mv=String(movementOf(labels,desc)||""), all=labelNames(labels).join(" ")+" "+String(title||"");
  if(/Plastic Collection/i.test(all)) return "buyer";
  if(/Plastic Delivery|Stock Delivery/i.test(all)) return "supplier";
  if(/Delivers and Collects/i.test(mv)) return "both";
  if(/Customer Collects|Collects$/i.test(mv)) return "collects";
  if(/Customer Delivers|Seller Delivers|Delivers$/i.test(mv)) return "delivers";
  if(/Skip Exchange|\bwaste\b|\bskip\b|\bscrap\b/i.test(all)) return "waste";
  if(/Plastic Collection/i.test(all)) return "buyer";
  if(/Plastic Delivery|Stock Delivery/i.test(all)) return "supplier";
  return "";
}
var ARRIVAL_WHO={collects:"Customer collecting",delivers:"Customer arriving",both:"Customer",waste:"Waste carrier",buyer:"Buyer collecting",supplier:"Supplier arriving"};
function arrivalText(kind,from,by,collectAt){
  // ANY ARRIVAL CAN BE A WINDOW (Sam, 2 Oct 2026: "Drop off can be estimated also at times"): one time reads "around",
  // two read "between"
  if(!kind) return "";
  var when=function(a,b){ return a&&b?"between "+a+" and "+b:a?"around "+a:""; };
  if(kind==="both"){ var bits=[]; if(from) bits.push("arrives "+when(from,by)); if(collectAt) bits.push("collects around "+collectAt); return bits.length?"Customer "+bits.join(", "):""; }
  if(kind==="waste") return from?"Waste carrier "+when(from,by):"";
  return from?ARRIVAL_WHO[kind]+" "+when(from,by):"";
}
function arrivalMissing(kind,from,by,collectAt){ if(!kind) return false; if(kind==="both") return !from||!collectAt; return !from; }
function arrivalWarning(kind,day){
  return ({collects:"customer collecting "+day+" with no time. Ask them when, so someone is ready.",
    delivers:"customer delivering "+day+" with no time. Ask them when, so someone is ready.",
    both:"customer delivering and collecting "+day+" without both times. Ask them when, so someone is ready.",
    waste:"waste carrier coming "+day+" with no time. Ask for their window.",
    buyer:"buyer collecting "+day+" with no time. Ask them when.",
    supplier:"supplier delivering "+day+" with no time. Ask them when."})[kind]||"";
}
// the CRM's drop-off plan writes "Arriving: 10:00 am" on the card; take it as the arrival time until someone changes it
function arrivalFromDesc(desc){ var m=/Arriving:\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/i.exec(String(desc||"")); if(!m) return ""; var h=parseInt(m[1],10); if(m[3]&&/pm/i.test(m[3])&&h<12) h+=12; if(m[3]&&/am/i.test(m[3])&&h===12) h=0; return String(h).padStart(2,"0")+":"+m[2]; }

if(typeof document!=="undefined"&&document.head&&!document.getElementById("dgridcss")){ var __st=document.createElement("style"); __st.id="dgridcss"; __st.textContent=PREP_GRID_CSS; document.head.appendChild(__st); }
