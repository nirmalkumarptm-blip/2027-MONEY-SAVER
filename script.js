(() => {
  "use strict";
  const KEY = "moneySaver2027_v1";
  const $ = id => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n) || 0);
  const fresh = () => ({ target: 0, theme: "dark", transactions: [], challengeDays: [], challengeWeeks: [] });
  let state = load();
  let toastTimer;
  function load() {
    try {
      const v=JSON.parse(localStorage.getItem(KEY));
      if(!v||!Array.isArray(v.transactions))return fresh();
      const data={...fresh(),...v};
      data.challengeWeeks=Array.isArray(data.challengeWeeks)?data.challengeWeeks:[];
      data.challengeDays=Array.isArray(data.challengeDays)?data.challengeDays:[];
      const keep=[];
      data.transactions.forEach(t=>{
        const category=String(t.category||"").trim().toLowerCase();
        const note=String(t.note||"");
        const weekly=category==="52 weeks challenge"||category==="weekly challenge";
        const daily=category==="100 days challenge";
        if(weekly){
          const match=note.match(/week\s*(\d+)/i);
          const date=new Date((t.date||today())+"T00:00:00");
          const yearStart=new Date(date.getFullYear(),0,1);
          const week=match?Math.max(0,Number(match[1])-1):Math.max(0,Math.floor((date-yearStart)/604800000));
          const index=data.challengeWeeks.findIndex(x=>(typeof x==="number"?x:x.week)===week);
          const entry={week,amount:Number(t.amount)||0,date:t.date||today()};
          if(index>=0)data.challengeWeeks[index]=entry;else data.challengeWeeks.push(entry);
        }else if(daily){
          const index=data.challengeDays.findIndex(x=>(typeof x==="string"?x:x.date)===t.date);
          const entry={date:t.date||today(),amount:Number(t.amount)||0};
          if(index>=0)data.challengeDays[index]=entry;else data.challengeDays.push(entry);
        }else keep.push(t);
      });
      data.transactions=keep;
      localStorage.setItem(KEY,JSON.stringify(data));
      return data;
    }catch{return fresh();}
  }
  function persist() { localStorage.setItem(KEY, JSON.stringify(state)); render(); }
  function notify(msg) { const el = $("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400); }
  function totals(list = state.transactions) { return list.reduce((a, t) => { if (t.type === "deposit") a.in += t.amount; else a.out += t.amount; return a; }, { in: 0, out: 0 }); }
  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
  function render() {
    const sums = totals(), balance = sums.in - sums.out, year = new Date().getFullYear();
    $("balance").textContent = money(balance); $("deposited").textContent = money(sums.in); $("withdrawn").textContent = money(sums.out);
    $("targetAmount").textContent = money(state.target); $("targetCaption").textContent = state.target ? "Your 2027 goal" : "Set your yearly target";
    const pct = state.target > 0 ? Math.min(100, Math.round(sums.in / state.target * 100)) : 0;
    $("progressPercent").textContent = pct + "%"; $("progressRing").style.background = `conic-gradient(var(--green) ${pct * 3.6}deg, var(--panel2) 0deg)`;
    $("progressSaved").textContent = money(sums.in) + " saved"; $("progressRemaining").textContent = state.target ? money(Math.max(0, state.target - sums.in)) + " to reach your target" : "Set a target to begin tracking.";
    $("progressBar").style.width = pct + "%";
    const month = today().slice(0, 7), monthDeposits = state.transactions.filter(t => t.type === "deposit" && t.date.slice(0, 7) === month);
    const monthTotal = monthDeposits.reduce((s,t) => s+t.amount,0); $("monthSaved").textContent = money(monthTotal); $("monthCount").textContent = monthDeposits.length;
    $("dailyAverage").textContent = money(monthTotal / Math.max(1, new Date().getDate()));
    $("recentList").innerHTML = renderRows(state.transactions.slice().sort(sortNewest).slice(0,5));
    $("transactionList").innerHTML = renderRows(filteredTransactions());
    $("reportDeposits").textContent = money(state.transactions.filter(t=>t.type==="deposit" && t.date.startsWith(String(year))).reduce((s,t)=>s+t.amount,0));
    $("reportWithdrawals").textContent = money(state.transactions.filter(t=>t.type==="withdrawal" && t.date.startsWith(String(year))).reduce((s,t)=>s+t.amount,0));
    $("reportNet").textContent = money(balance); $("reportCount").textContent = state.transactions.length;
    $("targetInput").value = state.target || "";
    const weeklyEntries=state.challengeWeeks||[],dailyEntries=state.challengeDays||[];
    const weeklyTotal=weeklyEntries.reduce((s,x)=>s+(typeof x==="object"?Number(x.amount)||0:0),0),dailyTotal=dailyEntries.reduce((s,x)=>s+(typeof x==="object"?Number(x.amount)||0:0),0);
    $("weeklyStatus").textContent=weeklyEntries.length+" of 52 weeks recorded · Challenge total "+money(weeklyTotal)+" (not added to balance)";
    $("dailyStatus").textContent=dailyEntries.length+" of 100 days recorded · Challenge total "+money(dailyTotal)+" (not added to balance)";
    renderChart();
    document.body.classList.toggle("light", state.theme === "light");
    $("themeBtn").textContent = state.theme === "light" ? "☾" : "☼";
  }
  function sortNewest(a,b) { return (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0); }
  function renderRows(list) {
    if (!list.length) return '<div class="empty-state">No transactions yet. Add your first savings entry.</div>';
    return list.map(t => `<div class="transaction-item"><div class="transaction-symbol">${t.type === "deposit" ? "↓" : "↑"}</div><div class="transaction-main"><strong>${escapeHtml(t.category || "Transaction")}</strong><small>${escapeHtml(t.date)} · ${escapeHtml(t.note || t.type)}</small></div><div class="transaction-amount ${t.type}">${t.type === "deposit" ? "+" : "−"}${money(t.amount)}</div><button class="delete-transaction" data-delete="${escapeHtml(t.id)}" aria-label="Delete transaction" title="Delete transaction">×</button></div>`).join("");
  }
  function filteredTransactions() {
    const q = ($("searchTransactions")?.value || "").toLowerCase(), type = $("filterType")?.value || "all";
    return state.transactions.slice().sort(sortNewest).filter(t => (type === "all" || t.type === type) && [t.category,t.note,t.date].join(" ").toLowerCase().includes(q));
  }
  function renderChart() {
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], year = new Date().getFullYear();
    const vals = months.map((_,i)=>state.transactions.filter(t=>t.type==="deposit" && t.date.startsWith(year+"-"+String(i+1).padStart(2,"0"))).reduce((s,t)=>s+t.amount,0));
    const max = Math.max(1,...vals);
    $("monthlyChart").innerHTML = vals.map((v,i)=>`<div class="bar-col"><b>${v ? money(v).replace("₹","₹") : ""}</b><div class="bar" style="height:${Math.max(3,v/max*100)}%"></div><small>${months[i]}</small></div>`).join("");
  }
  function showView(name) {
    document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
    document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
    const labels = {dashboard:"Dashboard",transactions:"Transactions",challenges:"Challenges",reports:"Reports",settings:"Settings & Backup"};
    $("pageTitle").textContent = labels[name] || "Dashboard"; $("sidebar").classList.remove("open");
  }
  function openEntry(type = "deposit", category = "Daily savings") {
    $("entryType").value = type; $("entryCategory").value = category; $("entryDate").value = today(); $("entryAmount").value = ""; $("entryNote").value = ""; $("formError").textContent = ""; $("entryDialog").showModal();
  }
  function addTransaction(type, amount, category, date, note) {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
    const sums = totals(), balance = sums.in - sums.out;
    if (type === "withdrawal" && amount > balance) throw new Error("Withdrawal cannot be more than your available balance.");
    state.transactions.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random())), type, amount, category, date, note, createdAt: Date.now() });
    persist();
  }
  document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).toUpperCase();
  $("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("themeBtn").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";persist();});
  $("quickAdd").addEventListener("click",()=>openEntry()); $("addTransaction").addEventListener("click",()=>openEntry());
  $("saveEntry").addEventListener("click",e=>{
    e.preventDefault();
    try { addTransaction($("entryType").value,Number($("entryAmount").value),$("entryCategory").value,$("entryDate").value,$("entryNote").value.trim()); $("entryDialog").close(); notify("Transaction saved."); }
    catch(err) {$("formError").textContent=err.message;}
  });
  $("saveTarget").addEventListener("click",()=>{const v=Number($("targetInput").value);if(!Number.isFinite(v)||v<0){notify("Enter a valid target.");return;}state.target=v;persist();notify("Savings target updated.");});
  $("searchTransactions").addEventListener("input",()=>{$("transactionList").innerHTML=renderRows(filteredTransactions());});
  $("filterType").addEventListener("change",()=>{$("transactionList").innerHTML=renderRows(filteredTransactions());});
  $("weeklySave").addEventListener("click",()=>{
    const amount=Number($("weeklyAmount").value),now=new Date(),start=new Date(now.getFullYear(),0,1),week=Math.floor((now-start)/604800000);
    const done=(state.challengeWeeks||[]).some(x=>(typeof x==="number"?x:x.week)===week);
    if(done){notify("This week already recorded.");return;}
    if(!Number.isFinite(amount)||amount<=0){notify("Enter a valid weekly challenge amount.");return;}
    state.challengeWeeks.push({week,amount,date:today()});persist();notify("Weekly challenge recorded separately. Add a deposit only when you actually save the money.");
  });
  $("dailySave").addEventListener("click",()=>{
    const amount=Number($("dailyAmount").value),done=(state.challengeDays||[]).some(x=>(typeof x==="string"?x:x.date)===today());
    if(done){notify("Today already recorded.");return;}
    if(!Number.isFinite(amount)||amount<=0){notify("Enter a valid daily challenge amount.");return;}
    state.challengeDays.push({date:today(),amount});persist();notify("Daily challenge recorded separately. Add a deposit only when you actually save the money.");
  });
  $("backupBtn").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="money-saver-2027-backup.json";a.click();URL.revokeObjectURL(url);notify("Backup downloaded.");});
  $("restoreInput").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.transactions)||typeof data.target!=="number")throw new Error();if(!confirm("Replace current app data with this backup?"))return;state={...fresh(),...data};persist();notify("Backup restored.");}catch{notify("That backup file is not valid.");}e.target.value="";});
  $("clearData").addEventListener("click",()=>{if(confirm("Delete all savings transactions, target and challenge progress? This cannot be undone unless you have a backup.")){state=fresh();persist();notify("App data deleted.");}});
  function downloadPdfReport() {
    const year = new Date().getFullYear();
    const sums = totals();
    const weekly = (state.challengeWeeks || []).slice().sort((a,b)=>(a.week??a)-(b.week??b));
    const daily = (state.challengeDays || []).slice().sort((a,b)=>(a.date||a).localeCompare(b.date||b));
    const weeklyTotal = weekly.reduce((n,x)=>n+(typeof x==="object"?Number(x.amount)||0:0),0);
    const dailyTotal = daily.reduce((n,x)=>n+(typeof x==="object"?Number(x.amount)||0:0),0);
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const monthValues = months.map((_,i)=>{
      const key=year+"-"+String(i+1).padStart(2,"0");
      return state.transactions.filter(t=>t.type==="deposit"&&String(t.date||"").startsWith(key)).reduce((n,t)=>n+(Number(t.amount)||0),0);
    });
    const transactions=state.transactions.slice().sort(sortNewest);
    const pages=[];
    const gold=[0.31,0.55,1.00], pale=[0.84,0.89,0.96], ink=[0.035,0.071,0.125], panel=[0.086,0.133,0.200], muted=[0.58,0.66,0.75], white=[0.96,0.97,0.99], red=[0.92,0.38,0.40], green=[0.75,0.78,0.82];
    const ascii=s=>String(s??"").replace(/₹/g,"INR ").normalize("NFKD").replace(/[^\x20-\x7E]/g,"");
    const esc=s=>ascii(s).replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
    function newPage(){const p=[];pages.push(p);return p;}
    function rect(p,x,y,w,h,color){p.push(color.map(v=>v.toFixed(3)).join(" ")+" rg "+x+" "+(842-y-h)+" "+w+" "+h+" re f");}
    function line(p,x1,y1,x2,y2,color=muted,width=0.6){p.push(color.map(v=>v.toFixed(3)).join(" ")+" RG "+width+" w "+x1+" "+(842-y1)+" m "+x2+" "+(842-y2)+" l S");}
    function txt(p,x,y,s,size=9,color=white,bold=false){p.push(color.map(v=>v.toFixed(3)).join(" ")+" rg BT /"+(bold?"F2":"F1")+" "+size+" Tf "+x+" "+(842-y-size)+" Td ("+esc(s)+") Tj ET");}
    function moneyShort(n){return money(n).replace(/\s/g,"");}
    function header(p,subtitle,pageNo){
      rect(p,0,0,595,842,ink);rect(p,0,0,595,8,gold);
      txt(p,38,31,"2027 MONEY SAVER",17,gold,true);
      txt(p,38,56,subtitle,9,pale,false);
      txt(p,430,36,"SAVINGS REPORT",8,muted,true);
      line(p,38,79,557,79,[0.30,0.27,0.21],0.7);
      txt(p,38,816,"PRIVATE FINANCIAL RECORD  •  GENERATED "+new Date().toLocaleDateString("en-IN"),7,muted);
      txt(p,535,816,String(pageNo),8,gold,true);
    }
    function card(p,x,y,w,label,value,detail){
      rect(p,x,y,w,82,panel);rect(p,x,y,3,82,gold);
      txt(p,x+14,y+14,label.toUpperCase(),7,muted,true);
      txt(p,x+14,y+34,value,16,gold,true);
      txt(p,x+14,y+59,detail,7,pale,false);
    }
    let p=newPage();header(p,"PERSONAL SAVINGS OVERVIEW",1);
    txt(p,38,101,"Your money, clearly accounted for.",17,white,true);
    txt(p,38,126,"Generated "+new Date().toLocaleString("en-IN")+"  |  Currency: Indian Rupees (INR)",8,muted);
    const net=sums.in-sums.out;
    card(p,38,151,164,"TOTAL DEPOSITS",moneyShort(sums.in),"All recorded deposits");
    card(p,215,151,164,"WITHDRAWALS",moneyShort(sums.out),"All recorded withdrawals");
    card(p,392,151,165,"AVAILABLE BALANCE",moneyShort(net),"Deposits minus withdrawals");
    card(p,38,246,253,"2027 SAVINGS TARGET",moneyShort(state.target),"Target progress: "+(state.target?Math.min(100,Math.round(sums.in/state.target*100))+"%":"Not set"));
    card(p,302,246,255,"TOTAL TRANSACTIONS",String(transactions.length),"Deposit and withdrawal records");
    // Two-column report area: monthly chart and separate challenge summary.
    rect(p,38,347,253,210,panel);rect(p,302,347,255,210,panel);
    txt(p,52,362,"MONTHLY DEPOSITS",9,gold,true);
    txt(p,316,362,"CHALLENGE TRACKER",9,gold,true);
    const max=Math.max(1,...monthValues);
    monthValues.forEach((v,i)=>{
      const x=54+i*18.5, h=Math.max(2,(v/max)*103);
      rect(p,x,526-h,11,h,v>0?gold:[0.28,0.25,0.20]);
      txt(p,x-1,532,months[i],5.5,muted);
    });
    txt(p,52,545,"Monthly totals shown for "+year,6.5,muted);
    txt(p,316,397,"52 WEEKS CHALLENGE",7,muted,true);
    txt(p,316,418,moneyShort(weeklyTotal),15,gold,true);
    txt(p,316,436,weekly.length+" weeks recorded · separate tracker",7,pale);
    line(p,316,452,543,452,[0.30,0.27,0.21],0.6);
    txt(p,316,472,"100 DAYS CHALLENGE",7,muted,true);
    txt(p,316,493,moneyShort(dailyTotal),15,gold,true);
    txt(p,316,511,daily.length+" days recorded · separate tracker",7,pale);
    txt(p,316,537,"Challenge totals are NOT included",6.5,muted);
    txt(p,316,547,"in available balance or deposits.",6.5,muted);
    txt(p,38,582,"TRANSACTION HISTORY",10,gold,true);
    txt(p,38,599,"All actual deposits and withdrawals · newest first",7,muted);
    function tableHead(page,y){
      rect(page,38,y,519,20,[0.20,0.18,0.14]);
      txt(page,47,y+5,"DATE",6.5,gold,true);txt(page,128,y+5,"TYPE",6.5,gold,true);
      txt(page,190,y+5,"CATEGORY / NOTE",6.5,gold,true);txt(page,492,y+5,"AMOUNT",6.5,gold,true);
    }
    let y=615;tableHead(p,y);y+=20;
    const firstRows=transactions.slice(0,9);
    if(!firstRows.length){txt(p,48,y+12,"No transactions recorded yet.",8,muted);y+=24;}
    firstRows.forEach((t,i)=>{
      if(y>785)return;
      if(i%2===0)rect(p,38,y,519,18,[0.13,0.125,0.11]);
      txt(p,47,y+4,ascii(t.date||""),6.5,pale);
      txt(p,128,y+4,String(t.type||"").toUpperCase(),6.5,t.type==="withdrawal"?red:green,true);
      txt(p,190,y+4,ascii((t.category||"Transaction")+(t.note?" · "+t.note:"")).slice(0,47),6.2,pale);
      txt(p,492,y+4,moneyShort(t.amount),6.5,white,true);
      y+=18;
    });
    // Additional transaction pages keep the table readable and complete.
    let offset=9,pageNo=2;
    while(offset<transactions.length){
      p=newPage();header(p,"TRANSACTION HISTORY · CONTINUED",pageNo++);
      txt(p,38,101,"All remaining transaction records",13,white,true);
      y=130;tableHead(p,y);y+=20;
      const batch=transactions.slice(offset,offset+32);
      batch.forEach((t,i)=>{
        if(i%2===0)rect(p,38,y,519,19,[0.13,0.125,0.11]);
        txt(p,47,y+5,ascii(t.date||""),6.5,pale);
        txt(p,128,y+5,String(t.type||"").toUpperCase(),6.5,t.type==="withdrawal"?red:green,true);
        txt(p,190,y+5,ascii((t.category||"Transaction")+(t.note?" · "+t.note:"")).slice(0,47),6.2,pale);
        txt(p,492,y+5,moneyShort(t.amount),6.5,white,true);
        y+=19;
      });
      offset+=batch.length;
    }
    // Challenge detail pages are deliberately separate from real cash transactions.
    function addChallengePages(title,items,isWeekly){
      const rowsPerPage=30;
      const batches=[];
      for(let i=0;i<items.length;i+=rowsPerPage)batches.push(items.slice(i,i+rowsPerPage));
      if(!batches.length)batches.push([]);
      batches.forEach((batch,batchIndex)=>{
        const page=newPage();header(page,"CHALLENGE DETAILS · "+title,pageNo++);
        txt(page,38,101,title,15,white,true);
        txt(page,38,125,"Challenge entries are tracked separately and never change your available cash balance.",8,muted);
        rect(page,38,151,519,48,panel);
        txt(page,52,163,"TOTAL CHALLENGE AMOUNT",7,gold,true);
        txt(page,52,180,moneyShort(isWeekly?weeklyTotal:dailyTotal)+"  ·  "+items.length+" entries",11,white,true);
        txt(page,38,222,"RECORDS "+(batchIndex*rowsPerPage+1)+"–"+(batchIndex*rowsPerPage+batch.length)+" OF "+items.length,7,gold,true);
        let yy=240;
        rect(page,38,yy,519,20,[0.20,0.18,0.14]);
        txt(page,48,yy+6,isWeekly?"WEEK":"DATE",6.5,gold,true);
        txt(page,205,yy+6,"RECORDED DATE",6.5,gold,true);
        txt(page,475,yy+6,"AMOUNT",6.5,gold,true);yy+=20;
        if(!batch.length){txt(page,48,yy+9,"No challenge entries recorded.",8,muted);}
        batch.forEach((x,i)=>{
          if(i%2===0)rect(page,38,yy,519,18,[0.13,0.125,0.11]);
          txt(page,48,yy+5,isWeekly?"Week "+((x.week??x)+1):ascii(x.date||x),6.5,pale);
          txt(page,205,yy+5,ascii(x.date||""),6.5,pale);
          txt(page,475,yy+5,moneyShort(x.amount||0),6.5,white,true);yy+=18;
        });
      });
    }
    if(weekly.length)addChallengePages("52 WEEKS CHALLENGE",weekly,true);
    if(daily.length)addChallengePages("100 DAYS CHALLENGE",daily,false);
    // Build a standards-compliant, ASCII-only PDF with byte-accurate offsets.
    const objects=[];
    objects[1]="<< /Type /Catalog /Pages 2 0 R >>";
    objects[3]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
    objects[4]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
    const pageRefs=[];
    pages.forEach((commands,index)=>{
      const pageId=5+index*2,streamId=pageId+1;
      pageRefs.push(pageId+" 0 R");
      const stream=commands.join("\n");
      objects[streamId]="<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream";
      objects[pageId]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+streamId+" 0 R >>";
    });
    objects[2]="<< /Type /Pages /Kids ["+pageRefs.join(" ")+"] /Count "+pages.length+" >>";
    let pdf="%PDF-1.4\n";const offsets=[0];
    for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}
    const xref=pdf.length;pdf+="xref\n0 "+objects.length+"\n0000000000 65535 f \n";
    for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
    pdf+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
    const blob=new Blob([pdf],{type:"application/pdf"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="2027-money-saver-report.pdf";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);notify("Premium PDF report downloaded.");
  }
  $("exportPdf").addEventListener("click",downloadPdfReport);
  [$("transactionList"),$("recentList")].forEach(container=>container.addEventListener("click",e=>{const btn=e.target.closest("[data-delete]");if(!btn)return;const id=btn.dataset.delete,item=state.transactions.find(t=>t.id===id);if(!item)return;if(confirm("Delete this "+item.type+" of "+money(item.amount)+"? Your balance and reports will be updated.")){state.transactions=state.transactions.filter(t=>t.id!==id);persist();notify("Transaction deleted.");}}));
  if("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  render();
})();