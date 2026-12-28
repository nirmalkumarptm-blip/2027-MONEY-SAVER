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
          const match=note.match(/week\\s*(\\d+)/i);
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
    const year=new Date().getFullYear();
    const sums=totals();
    const weeklyTotal=(state.challengeWeeks||[]).reduce((n,x)=>n+(typeof x==="object"?Number(x.amount)||0:0),0);
    const dailyTotal=(state.challengeDays||[]).reduce((n,x)=>n+(typeof x==="object"?Number(x.amount)||0:0),0);
    const lines=[
      "2027 MONEY SAVER - SAVINGS REPORT",
      "Generated: "+new Date().toLocaleString("en-IN"),
      "",
      "SAVINGS SUMMARY",
      "Total deposits: "+money(sums.in),
      "Total withdrawals: "+money(sums.out),
      "Available balance: "+money(sums.in-sums.out),
      "Savings target: "+money(state.target),
      "",
      "CHALLENGES (TRACKED SEPARATELY - NOT INCLUDED IN BALANCE)",
      "52 Weeks Challenge: "+money(weeklyTotal),
      "100 Days Challenge: "+money(dailyTotal),
      "",
      "MONTHLY DEPOSITS"
    ];
    const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
    months.forEach((name,i)=>{
      const key=year+"-"+String(i+1).padStart(2,"0");
      const total=state.transactions.filter(t=>t.type==="deposit"&&String(t.date||"").startsWith(key)).reduce((n,t)=>n+t.amount,0);
      lines.push(name+": "+money(total));
    });
    lines.push("","TRANSACTION HISTORY");
    const tx=state.transactions.slice().sort(sortNewest);
    if(!tx.length) lines.push("No transactions recorded.");
    tx.forEach(t=>lines.push((t.date||"")+" | "+String(t.type||"").toUpperCase()+" | "+(t.category||"Transaction")+" | "+money(t.amount)+(t.note?" | "+t.note:"")));
    lines.push("","WEEKLY CHALLENGE ENTRIES");
    (state.challengeWeeks||[]).slice().sort((a,b)=>(a.week??a)-(b.week??b)).forEach(x=>lines.push("Week "+((x.week??x)+1)+" | "+(x.date||"")+" | "+money(x.amount||0)));
    lines.push("","DAILY CHALLENGE ENTRIES");
    (state.challengeDays||[]).slice().sort((a,b)=>(a.date||a).localeCompare(b.date||b)).forEach(x=>lines.push((x.date||x)+" | "+money(x.amount||0)));
    const printable=lines.flatMap(line=>{
      const textLine=String(line).replace(/₹/g,"INR ").normalize("NFKD").replace(/[^\\x20-\\x7E]/g,"");
      if(!textLine)return [""];
      const chunks=[];for(let i=0;i<textLine.length;i+=88)chunks.push(textLine.slice(i,i+88));
      return chunks;
    });
    const pages=[];
    for(let i=0;i<printable.length;i+=44)pages.push(printable.slice(i,i+44));
    const esc=value=>value.replace(/\\\\/g,"\\\\\\\\").replace(/\\(/g,"\\\\(").replace(/\\)/g,"\\\\)");
    const objects=[];
    objects[1]="<< /Type /Catalog /Pages 2 0 R >>";
    objects[3]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
    const pageRefs=[];
    pages.forEach((page,index)=>{
      const pageId=4+index*2,contentId=pageId+1;
      pageRefs.push(pageId+" 0 R");
      const commands=["BT","/F1 10 Tf","50 790 Td","14 TL"];
      page.forEach((line,lineIndex)=>commands.push("("+esc(line)+") Tj"+(lineIndex<page.length-1?" T*":"")));
      commands.push("ET");
      const stream=commands.join("\\n");
      objects[contentId]="<< /Length "+stream.length+" >>\\nstream\\n"+stream+"\\nendstream";
      objects[pageId]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+contentId+" 0 R >>";
    });
    objects[2]="<< /Type /Pages /Kids ["+pageRefs.join(" ")+"] /Count "+pages.length+" >>";
    let pdf="%PDF-1.4\\n";
    const offsets=[0];
    for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=i+" 0 obj\\n"+objects[i]+"\\nendobj\\n";}
    const xref=pdf.length;
    pdf+="xref\\n0 "+objects.length+"\\n0000000000 65535 f \\n";
    for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \\n";
    pdf+="trailer\\n<< /Size "+objects.length+" /Root 1 0 R >>\\nstartxref\\n"+xref+"\\n%%EOF";
    const blob=new Blob([pdf],{type:"application/pdf"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="2027-money-saver-report.pdf";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    notify("PDF report downloaded.");
  }
  $("exportPdf").addEventListener("click",downloadPdfReport);
  [$("transactionList"),$("recentList")].forEach(container=>container.addEventListener("click",e=>{const btn=e.target.closest("[data-delete]");if(!btn)return;const id=btn.dataset.delete,item=state.transactions.find(t=>t.id===id);if(!item)return;if(confirm("Delete this "+item.type+" of "+money(item.amount)+"? Your balance and reports will be updated.")){state.transactions=state.transactions.filter(t=>t.id!==id);persist();notify("Transaction deleted.");}}));
  if("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  render();
})();