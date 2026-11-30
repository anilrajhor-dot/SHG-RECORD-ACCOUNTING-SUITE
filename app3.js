/* ============================================================ MONTH-END CLOSING */
// Runs every reconciliation check (data validation, Trial Balance, cash/bank, loans, CIF,
// savings, data quality) before allowing a month to be locked, matching item 18. This is the
// single place a month actually gets closed — the quick "Close Period" control in Settings
// remains for convenience but performs the same underlying closeMonth() function.
function monthClosingChecklist(ym){
  const from = ym+'-01';
  const [y,m] = ym.split('-').map(Number);
  const to = ym+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0');
  const tb = generateTrialBalance();
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length, dqAmber = dq.filter(i=>i.sev==='amber').length;
  const monthHasMeeting = DB.meetings.some(mt=>mt.date>=from && mt.date<=to);
  return [
    {label:'Trial Balance', ok: tb.diff===0, detail: tb.diff===0?'Debit = Credit':'Mismatch of '+rupee(Math.abs(tb.diff))},
    {label:'Cash reconciliation', ok: accountBalance('CASH')>=0, detail: rupee(accountBalance('CASH'))},
    {label:'Bank reconciliation', ok: accountBalance('BANK')>=0, detail: rupee(accountBalance('BANK'))},
    {label:'Loan sub-ledger', ok: DB.loans.every(l=>loanOutstanding(l.id).principal>=-0.5), detail: DB.loans.length+' loan(s) checked'},
    {label:'CIF reconciliation', ok: accountBalance('CIF')>=0, detail: rupee(accountBalance('CIF'))},
    {label:'Savings ledger', ok: activeMembers().every(mem=>memberSavingsBalance(mem.id)>=-0.5), detail: activeMembers().length+' member(s) checked'},
    {label:'Meeting recorded this month', ok: monthHasMeeting, detail: monthHasMeeting?'Yes':'No meeting found for '+ym, warnOnly:true},
    {label:'Data Quality', ok: dqRed===0, detail: dqRed+' critical, '+dqAmber+' warning(s)'}
  ];
}
function closeMonth(ym, override){
  const checklist = monthClosingChecklist(ym);
  const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
  if(criticalFails.length && !override){
    return {ok:false, checklist, reason:'critical'};
  }
  if(!DB.closedPeriods.includes(ym)) DB.closedPeriods.push(ym);
  const g = saveGradeSnapshot(ym, true);
  logAudit('MONTH_CLOSE', ym+' closed'+(criticalFails.length?' with authorised override ('+criticalFails.length+' unresolved item(s))':'')+' — grade '+(g.gradePending?'Pending':g.grade));
  return {ok:true, checklist, grade:g};
}
function viewMonthClosing(){
  let html = `<div class="section-title"><h2>Month-End Closing</h2></div>`;
  html += `<div class="msg info">Closing a month validates every ledger, locks it against accidental editing, and permanently saves that month's grading snapshot. Corrections after closing are always made by reversal, never by silent editing.</div>`;
  const ym = monthKey(todayStr());
  html += `<div class="card"><h3>Close ${ym}</h3><div id="closingChecklist"></div>
    <div class="row" style="margin-top:10px">
      <button class="btn" onclick="runMonthClose('${ym}', false)">Run Closing Checklist</button>
    </div></div>`;
  html += `<div class="card"><h3>Closed Periods</h3>${DB.closedPeriods.length ? tbl(['Month','Grade at Closing','Monthly Statements',''],
    DB.closedPeriods.slice().sort().reverse().map(p=>{
      const h = DB.grading.history[p];
      const b = mstMonthBounds(p); const sh = mstHistEntry(b.from,b.to);
      const stText = sh ? (sh.sentAt?'Sent':(sh.sharedAt?'Shared':(sh.printedAt?'Printed':'Generated'))) : 'Ready';
      return [p, h ? (h.gradePending?'Pending':h.grade)+' ('+h.overall.toFixed(1)+'%)' : '—',
        `${badge('Monthly Statements: '+stText, sh?'green':'amber')} <button class="btn small secondary" onclick="mstOpenFor('${p}')">${sh?'Open Statements':'Generate Monthly Statements'}</button>`,
        `<button class="btn small secondary" onclick="reopenPeriodFrom('closing','${p}')">Reopen</button>`];
    })) : `<div class="empty">No months closed yet.</div>`}</div>`;
  setTimeout(()=>runMonthClose(ym,false),0);
  return html;
}
function renderChecklist(ym, checklist){
  const el = document.getElementById('closingChecklist');
  if(!el) return;
  const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
  el.innerHTML = checklist.map(c=>`<div class="qcard" style="margin-bottom:6px"><span class="dot ${c.ok?'green':(c.warnOnly?'amber':'red')}"></span><b>${esc(c.label)}</b> — ${esc(c.detail)}</div>`).join('')
    + (criticalFails.length ?
        `<div class="msg err" style="margin-top:8px">${criticalFails.length} critical item(s) failed. Resolve them, or close with an authorised override (recorded in the audit trail).</div>
         <button class="btn danger" style="margin-top:6px" onclick="runMonthClose('${ym}', true)">Close Anyway (Authorised Override)</button>`
      : `<div class="msg ok" style="margin-top:8px">All critical checks passed.</div>
         <button class="btn" style="margin-top:6px" onclick="doCloseMonth('${ym}', false)">Confirm & Close ${esc(ym)}</button>`);
}
function runMonthClose(ym, allowOverride){
  const checklist = monthClosingChecklist(ym);
  renderChecklist(ym, checklist);
  if(allowOverride){
    const criticalFails = checklist.filter(c=>!c.ok && !c.warnOnly);
    if(criticalFails.length && confirm('Close '+ym+' with '+criticalFails.length+' unresolved critical item(s)? This will be recorded in the audit trail as an authorised override.')){
      doCloseMonth(ym, true);
    }
  }
}
function doCloseMonth(ym, override){
  const result = closeMonth(ym, override);
  if(!result.ok){ flash('error','Cannot close '+ym+' — critical checks failed. Resolve them or use the authorised override.'); render(); return; }
  flash('ok', ym+' closed. Grade: '+(result.grade.gradePending?'Pending':result.grade.grade)+'. Monthly Statements: Ready — open Monthly Member Statements to generate them.');
  render();
}
function reopenPeriodFrom(fromRoute, ym){
  if(!confirm('Reopen '+ym+'? This allows further postings and edits in this period.')) return;
  DB.closedPeriods = DB.closedPeriods.filter(p=>p!==ym);
  logAudit('REOPEN_PERIOD', ym+' reopened');
  flash('ok', ym+' reopened.');
  ROUTE = fromRoute; render();
}

/* ============================================================ AUDIT TRAIL */
function viewAudit(){
  let html = `<div class="section-title"><h2>Audit Trail</h2></div>`;
  html += `<div class="card">${DB.auditLog.length ? tbl(['When','User','Role','Action','Details'],
    DB.auditLog.slice(0,500).map(a=>[fmtDate(a.ts.slice(0,10))+' '+a.ts.slice(11,16), esc(a.user), esc(a.role), esc(a.action), esc(a.details)])) :
    `<div class="empty">No activity recorded yet.</div>`}</div>`;
  return html;
}

/* ============================================================ REPORTS */
const REPORT_LIST = [
  {id:'members', label:'Member Register'},
  {id:'savings', label:'Members Savings Register'},
  {id:'loans', label:'Members Loan Register'},
  {id:'cif', label:'CIF Statement'},
  {id:'revolvingfund', label:'Revolving Fund Statement'},
  {id:'bankloans', label:'Bank Loan to SHG (TL/CC) Statement'},
  {id:'attendance', label:'Attendance Register'},
  {id:'transactions', label:'Transactions Register'},
  {id:'trialbalance', label:'Trial Balance'},
  {id:'grading', label:'SHG Performance (Grading) Report'},
  {id:'dataquality', label:'Data Quality Report'}
];
function viewReports(){
  let html = `<div class="section-title"><h2>Reports</h2></div><div class="card">`;
  REPORT_LIST.forEach(r=>{ html += `<div class="row" style="margin-bottom:6px"><button class="btn secondary" onclick="exportCSV('${r.id}')">${esc(r.label)} (CSV)</button><button class="btn secondary small" onclick="shareReportCSV('${r.id}','${esc(r.label)}')">Share</button></div>`; });
  html += `<div class="hint" style="margin-top:8px">Use your browser's Print (Ctrl/Cmd+P) on any screen — Cash Book, Ledger, Balance Sheet, Loan Schedule, Meeting register and others — to save a PDF copy for records or audit. LokOS-mapped exports with a readiness check are under LokOS Data Readiness & Export.</div></div>`;
  return html;
}
function shareReportCSV(kind, label){
  const {headers, rows} = buildExportData(kind);
  shareFile(kind+'_export.csv', toCSV(headers, rows), 'text/csv', (DB.profile.name||'SHG')+' — '+label);
}

/* ============================================================ REGISTERS (PRINTABLE) */
// "Other registers required as per guidelines" are not separate data stores — they are views
// over the same transactions/meetings/loans this app already records, filtered to a chosen
// period and laid out the way a register is normally kept, then printed via the browser's own
// Print (window.print()); the print CSS in <style> hides the sidebar/topbar/controls so only
// the register itself is printed.
// The 15 standard Books/Registers every DAY-NRLM SHG is expected to maintain (per the usual
// SHG book-keeping checklist used by SRLMs/banks), numbered to match that checklist so a field
// functionary can find the one they're asked for at a glance. A few registers this app already
// kept for other reasons (plain Meeting Register, Attendance, Interest, the old combined Pass
// Book) are still useful and are kept available under "Additional Registers" below, even though
// they aren't one of the 15 — nothing that used to work is removed, only reorganised.
const REGISTER_LIST = [
  {grp:'Standard SHG Books / Registers'},
  {id:'members', label:'1. Members Register'},
  {id:'minutes', label:'2. Minutes Book'},
  {id:'savings', label:'3. Savings Register'},
  {id:'loan', label:'4. Internal Loan Register'},
  {id:'repayment', label:'5. Loan Repayment Register'},
  {id:'cashbook', label:'6. Cash Book'},
  {id:'bankbook', label:'7. Bank Book / Bank Register'},
  {id:'ledger', label:'8. General Ledger'},
  {id:'memberledger', label:'9. Member-wise Ledger'},
  {id:'assets', label:'10. Stock/Asset Register'},
  {id:'receiptspayments', label:'11. Receipts & Payments Account'},
  {id:'incomeexpenditure', label:'12. Income & Expenditure Account'},
  {id:'trialbalance', label:'13. Trial Balance'},
  {id:'balancesheet', label:'14. Balance Sheet'},
  {id:'loancif', label:'15. Loan/CIF Register'},
  {grp:'Additional Registers'},
  {id:'meeting', label:'Meeting Register'},
  {id:'attendance', label:'Attendance Register'},
  {id:'interest', label:'Interest Register'},
  {id:'passbook', label:'Individual Pass Book (Savings + Loan, combined)'},
  {id:'actionpoints', label:'Action Points / Follow-up Tracker'}
];
// Registers that describe the SHG as of a point in time (a membership list, a position
// statement) rather than activity within a date range — the Period selector is hidden for these,
// and they always work off "to" (today, or the chosen year/month-end/custom end date) alone.
// Action points are a status list (open/completed), not period activity, so it belongs here too.
const REGISTERS_AS_ON = ['members','assets','trialbalance','balancesheet','actionpoints'];
// -- Action Points / Follow-up Tracker: every decision/action point raised across all meetings,
// newest first — the "action-point summary" referred to in the meeting-module enhancement spec,
// sharable via the same Print/Share/WhatsApp/Email mechanism as every other register. Not derived
// from, or posted to, the accounting ledger — purely a follow-up tracking list.
function registerActionPointsRows(){
  return (DB.actionPoints||[]).slice().sort((a,b)=>(a.createdDate||'')<(b.createdDate||'')?1:-1).map(ap=>{
    const mt = DB.meetings.find(m=>m.id===ap.meetingId);
    return [mt?fmtDate(mt.date):'—', esc(ap.topic||'—'), esc(ap.decision||'—'), esc(ap.responsible||'—'),
      ap.targetDate?fmtDate(ap.targetDate):'—', badge(ap.status, ap.status==='Completed'?'green':'amber')];
  });
}
function registersUI(){
  if(!window.__reg){ const to = todayStr();
    window.__reg = { period:'month', month: to.slice(0,7), year: to.slice(0,4), from: to.slice(0,8)+'01', to,
      register:'members', passMember: (DB.members[0]&&DB.members[0].id)||'' };
  }
  return window.__reg;
}
function registerSelectOptionsHTML(w){
  let out = '', openGroup = false;
  REGISTER_LIST.forEach(r=>{
    if(r.grp){ if(openGroup) out += '</optgroup>'; out += `<optgroup label="${esc(r.grp)}">`; openGroup = true; }
    else out += `<option value="${r.id}" ${w.register===r.id?'selected':''}>${esc(r.label)}</option>`;
  });
  if(openGroup) out += '</optgroup>';
  return out;
}
function registersPeriodRange(){
  const w = registersUI();
  let from, to, label;
  if(w.period==='month'){
    from = w.month+'-01';
    const d = new Date(w.month+'-01T00:00:00'); const last = new Date(d.getFullYear(), d.getMonth()+1, 0);
    to = last.toISOString().slice(0,10);
    label = 'Month: '+w.month;
  } else if(w.period==='year'){
    from = w.year+'-01-01'; to = w.year+'-12-31'; label = 'Year: '+w.year;
  } else {
    from = w.from; to = w.to; label = 'Period: '+fmtDate(w.from)+' to '+fmtDate(w.to);
  }
  return {w, from, to, label};
}
function updateRegField(field, val){ registersUI()[field] = val; render(); }
function registerMeetingRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    const coll = (mt.totals&&mt.totals.savings||0)+(mt.totals&&mt.totals.repayment||0);
    return [fmtDate(mt.date), esc(mt.place||'—'), mt.present+' / '+mt.totalMembers,
      (mt.totalMembers? Math.round(mt.present/mt.totalMembers*100):0)+'%',
      rightCell(rupee(coll)), rightCell(rupee(mt.totals&&mt.totals.expenses||0)), mt.minutes&&mt.minutes.length?mt.minutes.length+' item(s)':'—'];
  });
}
function registerAttendanceRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    const present = (mt.presentIds||[]).map(memberName).join(', ')||'—';
    const absent = (mt.absentIds||[]).map(memberName).join(', ')||'—';
    return [fmtDate(mt.date), mt.present+' / '+mt.totalMembers, esc(present), esc(absent)];
  });
}
function registerSavingsRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS')
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, esc(memberName(t.memberId)), rightCell(rupee(t.amount)), esc(t.narration||'')]);
}
function registerLoanRows(from,to){
  return DB.loans.filter(l=>l.disbursementDate>=from && l.disbursementDate<=to).sort((a,b)=>a.disbursementDate<b.disbursementDate?-1:1)
    .map(l=>[l.id, fmtDate(l.disbursementDate), esc(memberName(l.memberId)), esc(l.purpose||'—'), rightCell(rupee(l.principal)),
      l.interestRate+'%', rightCell(rupee(loanOutstanding(l.id).principal)), badge(l.status, l.status==='Closed'?'grey':'green')]);
}
function registerRepaymentRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && (t.type==='Loan Repayment'||t.type==='Interest Received'))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, esc(memberName(t.memberId)), t.loanId||'—', t.type==='Loan Repayment'?rightCell(rupee(t.amount)):'',
      t.type==='Interest Received'?rightCell(rupee(t.amount)):'', esc(t.narration||'')]);
}
function registerInterestRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && (t.credit==='INTEREST_INCOME'||t.credit==='BANK_INTEREST'||t.debit==='EXP_Interest Paid'))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>[fmtDate(t.date), t.voucherNo, t.credit==='INTEREST_INCOME'?'Interest Received — Internal Lending':(t.credit==='BANK_INTEREST'?'Interest Earned — Bank Deposits':'Interest Paid'),
      t.memberId?esc(memberName(t.memberId)):'—', rightCell(rupee(t.amount)), esc(t.narration||'')]);
}
function registerBookRows(code, from, to){
  let bal = 0;
  const rows = [];
  DB.transactions.filter(t=>(t.debit===code||t.credit===code) && t.date<from).sort((a,b)=>a.date<b.date?-1:1)
    .forEach(t=>{ bal += t.debit===code? t.amount : -t.amount; });
  const opening = bal;
  DB.transactions.filter(t=>(t.debit===code||t.credit===code) && t.date>=from && t.date<=to).sort((a,b)=>a.date<b.date?-1:1)
    .forEach(t=>{
      const isDr = t.debit===code; bal += isDr? t.amount : -t.amount;
      rows.push([fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isDr?rightCell(rupee(t.amount)):'', !isDr?rightCell(rupee(t.amount)):'', rightCell(rupee(bal))]);
    });
  return {opening, closing:bal, rows};
}
function registerLedgerRows(from,to){
  return allLedgerCodes().map(c=>{
    // period movement: filter manually since ledgerMovement only supports upToDate/fromDate as inclusive bounds
    let dr=0, cr=0, openDr=0, openCr=0;
    DB.transactions.forEach(t=>{
      if(t.debit!==c && t.credit!==c) return;
      if(t.date<from){ if(t.debit===c) openDr+=t.amount; if(t.credit===c) openCr+=t.amount; return; }
      if(t.date>to) return;
      if(t.debit===c) dr+=t.amount; if(t.credit===c) cr+=t.amount;
    });
    const type = accountType(c); const normalDebit = (type==='asset'||type==='expense');
    const opening = normalDebit ? openDr-openCr : openCr-openDr;
    const closing = opening + (normalDebit ? dr-cr : cr-dr);
    return {code:c, label:accountLabel(c), opening, dr, cr, closing};
  }).filter(r=>r.opening||r.dr||r.cr||r.closing);
}
// -- Register 1: Members Register — full details of every member, as of today; not period-wise,
// since who the members are isn't something that happens "within" a date range. --
function registerMembersRows(){
  return DB.members.map(m=>[m.id, esc(m.name), esc((m.relation||'W/o')+' '+(m.fatherHusband||'—')),
    esc(m.gender||'—'), esc(m.mobile||'—'), esc(m.village||'—'), fmtDate(m.doj), badge(m.status, m.status==='Active'?'green':'grey')]);
}
// -- Register 2: Minutes Book — the actual proceedings/decisions recorded against each meeting
// (not just attendance/collection totals, which the separate Meeting Register already covers). --
function registerMinutesRows(from,to){
  return DB.meetings.filter(mt=>mt.date>=from && mt.date<=to).sort((a,b)=>a.date<b.date?-1:1).map(mt=>{
    // Decision/Responsible/Target/Status are newer, optional fields — appended only when present,
    // so a meeting posted before they existed still renders exactly as it always did.
    const decisions = (mt.minutes&&mt.minutes.length)
      ? mt.minutes.map((a,i)=>{
          let line = (i+1)+'. '+esc(a.topic||'(untitled)')+(a.discussion?' — '+esc(a.discussion):'');
          if(a.decision) line += ' | Decision: '+esc(a.decision);
          if(a.responsible) line += ' | Responsible: '+esc(a.responsible);
          if(a.targetDate) line += ' | Target: '+fmtDate(a.targetDate);
          if(a.status) line += ' | Status: '+esc(a.status);
          return line;
        }).join('<br>')
      : '—';
    return [fmtDate(mt.date), esc(mt.place||'—'), mt.present+' / '+mt.totalMembers, decisions+(mt.nextMeetingDate?('<br><b>Next Meeting:</b> '+fmtDate(mt.nextMeetingDate)):'')];
  });
}
// -- Register 11: Receipts & Payments Account — every transaction that actually brought money
// into, or took money out of, Cash/Bank/UPI from/to an outside party (member, bank, VO/CLF,
// vendor, ...). A transfer between two of the SHG's own fund accounts (Cash→Bank, say) is neither
// a receipt nor a payment in this sense, so it's excluded here exactly as the existing Financial
// Statements screen already does for its own Receipts & Payments summary. --
function registerReceiptsPaymentsRows(from,to){
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to &&
      ((FUND_ACCOUNTS.includes(t.debit) && !FUND_ACCOUNTS.includes(t.credit)) || (FUND_ACCOUNTS.includes(t.credit) && !FUND_ACCOUNTS.includes(t.debit))))
    .sort((a,b)=>a.date<b.date?-1:1)
    .map(t=>{
      const isReceipt = FUND_ACCOUNTS.includes(t.debit);
      return [fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isReceipt?rightCell(rupee(t.amount)):'', !isReceipt?rightCell(rupee(t.amount)):''];
    });
}
function registerReceiptsPaymentsTotals(from,to){
  let receipts=0, payments=0;
  DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to).forEach(t=>{
    if(FUND_ACCOUNTS.includes(t.debit) && !FUND_ACCOUNTS.includes(t.credit)) receipts += t.amount;
    if(FUND_ACCOUNTS.includes(t.credit) && !FUND_ACCOUNTS.includes(t.debit)) payments += t.amount;
  });
  return {receipts: Math.round(receipts*100)/100, payments: Math.round(payments*100)/100};
}
// -- Register 12: Income & Expenditure Account, ICAI horizontal Dr/Cr format — the same figures
// and layout as the Financial Statements screen's own Income & Expenditure block, factored out
// here so it can be generated for any chosen period, not only the current financial year. --
function incomeExpenditureLines(from,to){
  const codes = allLedgerCodes();
  const expenseLines = codes.filter(c=>accountType(c)==='expense').map(c=>{
    const amt = Math.round((ledgerMovement(c,{fromDate:from,upToDate:to}).dr - ledgerMovement(c,{fromDate:from,upToDate:to}).cr)*100)/100;
    return {label:accountLabel(c), amt};
  }).filter(x=>x.amt>0);
  const incomeLines = codes.filter(c=>accountType(c)==='income').map(c=>{
    const amt = Math.round((ledgerMovement(c,{fromDate:from,upToDate:to}).cr - ledgerMovement(c,{fromDate:from,upToDate:to}).dr)*100)/100;
    return {label:accountLabel(c), amt};
  }).filter(x=>x.amt>0);
  const totalExpenditure = Math.round(expenseLines.reduce((s,x)=>s+x.amt,0)*100)/100;
  const totalIncome = Math.round(incomeLines.reduce((s,x)=>s+x.amt,0)*100)/100;
  return {expenseLines, incomeLines, totalExpenditure, totalIncome, surplus: Math.round((totalIncome-totalExpenditure)*100)/100};
}
function incomeExpenditureTableHTML(from,to){
  const {expenseLines, incomeLines, totalExpenditure, surplus} = incomeExpenditureLines(from,to);
  const drRows = expenseLines.map(x=>['To '+x.label, rightCell(rupee(x.amt))]);
  const crRows = incomeLines.map(x=>['By '+x.label, rightCell(rupee(x.amt))]);
  if(surplus>0) drRows.push(['To Excess of Income over Expenditure (transferred to Capital Fund)', rightCell('<b>'+rupee(surplus)+'</b>')]);
  if(surplus<0) crRows.push(['By Excess of Expenditure over Income (transferred to Capital Fund)', rightCell('<b>'+rupee(Math.abs(surplus))+'</b>')]);
  const ieTotal = Math.round((totalExpenditure + Math.max(0,surplus))*100)/100;
  while(drRows.length<crRows.length) drRows.push(['','']);
  while(crRows.length<drRows.length) crRows.push(['','']);
  let html = `<div class="tablewrap"><table><thead><tr><th>Expenditure</th><th>Amount</th><th>Income</th><th>Amount</th></tr></thead><tbody>
    ${drRows.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(crRows[i][0])}</td><td class="num">${crRows[i][1]?crRows[i][1].slice(3):''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td></tr>
  </tbody></table></div>`;
  if(!expenseLines.length && !incomeLines.length) html += `<div class="empty">No income or expenditure recorded for this period.</div>`;
  return html;
}
// -- Register 14: Balance Sheet, ICAI horizontal Liabilities/Assets format — same figures and
// layout as the Financial Statements screen's own Balance Sheet, factored out so it can be
// printed/shared on its own, as the standalone register it is under SHG book-keeping norms. --
// Raw figures behind the Balance Sheet, with no HTML in them — shared by balanceSheetTableHTML()
// (for the printed/on-screen table) and the Balance Sheet register's plain-text Share payload, so
// the two can never drift out of sync with each other.
function balanceSheetData(to){
  const cash = accountBalance('CASH'), bank = accountBalance('BANK'), upi = accountBalance('UPI');
  const loansOut = DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const otherAssets = accountBalance('OTHER_ASSETS');
  const corpus = calculateCorpus();
  const savings = corpus.savings, cif = corpus.cif, capitalFund = corpus.capitalFund, revolvingFund = corpus.revolvingFund;
  const otherLiab = accountBalance('OTHER_LIABILITIES');
  const bankTL = accountBalance('BANK_TL'), bankCC = accountBalance('BANK_CC');
  const assetRows = [
    ['Cash in Hand', cash], ['Bank Balance', bank], ['UPI Balance', upi],
    ['Loans to Members (Outstanding)', loansOut], ['Other Assets', otherAssets]
  ];
  const liabRows = [
    ['Capital Fund / General Fund', capitalFund], ['Community Investment Fund (CIF)', cif],
    ['Revolving Fund (RF)', revolvingFund], ['Members Savings', savings],
    ['Bank Term Loan (TL) Payable', bankTL], ['Bank Cash Credit (CC) Payable', bankCC],
    ['Other Liabilities', otherLiab]
  ];
  const totalAssets = Math.round((cash+bank+upi+loansOut+otherAssets)*100)/100;
  const totalLiabilities = Math.round((capitalFund+cif+revolvingFund+savings+bankTL+bankCC+otherLiab)*100)/100;
  return {assetRows, liabRows, totalAssets, totalLiabilities, diff: Math.round((totalAssets-totalLiabilities)*100)/100};
}
function balanceSheetTableHTML(to){
  const {assetRows, liabRows, totalAssets, totalLiabilities, diff} = balanceSheetData(to);
  let liabDisplay = liabRows.map(r=>[r[0], rightCell(rupee(r[1]))]), assetDisplay = assetRows.map(r=>[r[0], rightCell(rupee(r[1]))]);
  while(liabDisplay.length<assetDisplay.length) liabDisplay.push(['','']);
  while(assetDisplay.length<liabDisplay.length) assetDisplay.push(['','']);
  let html = `<div class="tablewrap"><table><thead><tr><th>Liabilities</th><th>Amount</th><th>Assets</th><th>Amount</th></tr></thead><tbody>
    ${liabDisplay.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(assetDisplay[i][0])}</td><td class="num">${assetDisplay[i][1]?assetDisplay[i][1].slice(3):''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="num"><b>${rupee(totalLiabilities)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(totalAssets)}</b></td></tr>
  </tbody></table></div>`;
  html += diff===0 ? `<div class="msg ok" style="margin-top:10px">Balance Sheet is balanced (Total Liabilities = Total Assets).</div>` :
    `<div class="msg err" style="margin-top:10px">Balance Sheet difference of ${rupee(Math.abs(diff))} detected — see Data Quality Check.</div>`;
  return html;
}
// -- Register 15: Loan/CIF Register — every loan-type facility together in one place: loans the
// SHG has given its own members (Member Loans), and CIF the SHG itself has received from the
// VO/CLF/NRLM (which Register 4, the Internal Loan Register, deliberately does not cover, being
// about lending BY the SHG, not borrowing BY it) — many SHGs are asked to maintain exactly this
// combined view since both are "loan" money with a sanction, a rate and a repayment schedule. --
function registerLoanCIFRows(from,to){
  const loanRows = DB.loans.filter(l=>l.disbursementDate>=from && l.disbursementDate<=to).map(l=>({
    date:l.disbursementDate,
    row:['Member Loan', l.id, fmtDate(l.disbursementDate), esc(memberName(l.memberId)), rightCell(rupee(l.principal)), l.interestRate+'%', rightCell(rupee(loanOutstanding(l.id).principal)), badge(l.status, l.status==='Closed'?'grey':'green')]
  }));
  const cifRows = DB.cif.filter(c=>c.date>=from && c.date<=to).map(c=>({
    date:c.date,
    row:['CIF (Received)', c.id, fmtDate(c.date), esc(c.source||'—'), rightCell(rupee(c.amount)), c.rate+'%', rightCell(rupee(cifTrancheOutstanding(c.id))), badge(c.status, c.status==='Closed'?'grey':'green')]
  }));
  return loanRows.concat(cifRows).sort((a,b)=>a.date<b.date?-1:1).map(x=>x.row);
}
// Strips a register table cell down to plain text for sharing (WhatsApp/email/clipboard) — undoes
// the rightCell() §R§ marker, drops HTML tags (badge spans, <b>, etc.), turns a <br> into "; " so a
// multi-line Minutes Book cell doesn't collapse into one run-on word, and decodes the handful of
// entities esc() can produce. Generic on purpose: every register's rows pass through it the same
// way, so a new register type gets working Share support for free without its own text-builder.
function stripHtmlForShare(s){
  if(s==null) return '';
  let str = String(s);
  if(str.startsWith('§R§')) str = str.slice(3);
  str = str.replace(/<br\s*\/?>/gi, '; ').replace(/<[^>]+>/g,'');
  str = str.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  return str.trim();
}
function registerRowsToPlainText(headers, rows){
  const lines = [headers.join(' | ')];
  rows.forEach(r=> lines.push(r.map(stripHtmlForShare).join(' | ')));
  return lines.join('\n');
}
// Shares the CURRENTLY DISPLAYED register (whatever viewRegisters() most recently built) via the
// device's native share sheet / clipboard, same mechanism as every other Share button in the app.
function shareRegister(){
  shareText(window.__registerShareTitle||'Register', window.__registerShareText||'Open a register first.');
}
// Opens the same register content shown on screen in a clean, chrome-free modal for a focused
// on-screen preview before printing — exactly what Print will produce (the print CSS already
// prints ONLY an open modal's content, hiding the sidebar/topbar, the same convention this app
// uses for the Appropriation Statement, Loan/CIF Schedule, MCP and Statement Extract). Printing or
// Sharing from inside this preview works exactly the same as from the main screen's own buttons.
function viewRegisterModal(){
  openModal(`<button class="close" onclick="closeModal()">×</button>${window.__registerBodyHtml||'<div class="empty">Open a register first.</div>'}
    <div class="row no-print" style="margin-top:10px">
      <button class="btn" onclick="window.print()">🖨 Print</button>
      <button class="btn secondary" onclick="shareRegister()">📤 Share</button>
    </div>`);
}
function viewRegisters(){
  const {w, from, to, label} = registersPeriodRange();
  const asOn = REGISTERS_AS_ON.includes(w.register);
  const periodLabel = asOn ? ('As on '+fmtDate(to)) : label;
  let html = `<div class="section-title no-print"><h2>Registers (Printable)</h2></div>`;
  html += `<div class="card no-print">
    <div class="row">
      <div class="field"><label>Register</label><select onchange="updateRegField('register', this.value)">
        ${registerSelectOptionsHTML(w)}
      </select></div>
      ${asOn ? '' : `<div class="field"><label>Period</label><select onchange="updateRegField('period', this.value)">
        <option value="month" ${w.period==='month'?'selected':''}>Month-wise</option>
        <option value="year" ${w.period==='year'?'selected':''}>Year-wise</option>
        <option value="custom" ${w.period==='custom'?'selected':''}>Specific Period</option>
      </select></div>
      ${w.period==='month'?`<div class="field"><label>Month</label><input type="month" value="${w.month}" onchange="updateRegField('month', this.value)"></div>`:''}
      ${w.period==='year'?`<div class="field"><label>Year</label><input type="number" min="2000" max="2100" value="${w.year}" onchange="updateRegField('year', this.value)"></div>`:''}
      ${w.period==='custom'?`<div class="field"><label>From</label><input type="date" value="${w.from}" onchange="updateRegField('from', this.value)"></div>
        <div class="field"><label>To</label><input type="date" value="${w.to}" onchange="updateRegField('to', this.value)"></div>`:''}`}
      ${(w.register==='passbook'||w.register==='memberledger')?`<div class="field"><label>Member</label><select onchange="updateRegField('passMember', this.value)">${DB.members.map(m=>`<option value="${m.id}" ${w.passMember===m.id?'selected':''}>${esc(m.name)}${m.status==='Deleted'?' (Deleted — kept for reference)':''}</option>`).join('')}</select></div>`:''}
    </div>
    <div class="row" style="margin-top:8px">
      <button class="btn secondary" onclick="viewRegisterModal()">👁 View / Print Preview</button>
      <button class="btn secondary" onclick="shareRegister()">📤 Share</button>
      <button class="btn" onclick="window.print()">🖨 Print this Register</button>
    </div>
    <p class="hint" style="margin-top:6px">"View / Print Preview" shows exactly what will print, without the menu/sidebar — use it to check the layout first. "Share" sends the same data as text via WhatsApp, email or any app on this device. Print uses the browser's own Print dialog (Ctrl/Cmd+P also works) — choose "Save as PDF" there for a soft copy, or print directly for a hard copy for record.</p>
  </div>`;

  const regLabel = (REGISTER_LIST.find(r=>r.id===w.register)||{}).label || 'Register';
  // shareHeaders/shareRows/shareBefore/shareAfter are filled in by whichever branch below runs, and
  // turned into the plain-text share payload right after the if/else chain — one shared mechanism
  // for every register rather than each branch building its own text (and risking drifting out of
  // sync with what's actually shown on screen).
  let shareHeaders = null, shareRows = null, shareBefore = [], shareAfter = [];
  let bodyHtml = `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>${esc(regLabel)} — ${esc(periodLabel)}</p></div>`;

  bodyHtml += `<div class="card"><h3 class="no-print">${esc(regLabel)} — ${esc(periodLabel)}</h3>`;
  if(w.register==='members'){
    const rows = registerMembersRows();
    shareHeaders = ['Member ID','Name',"Relation / Father's-Husband's Name",'Gender','Mobile','Village','Date of Joining','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No members yet.</div>`;
  } else if(w.register==='minutes'){
    const rows = registerMinutesRows(from,to);
    shareHeaders = ['Date','Place','Present/Total','Proceedings & Decisions']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='meeting'){
    const rows = registerMeetingRows(from,to);
    shareHeaders = ['Date','Place','Present/Total','Attendance %','Savings+Repayment Collected','Expenses','Minutes']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='attendance'){
    const rows = registerAttendanceRows(from,to);
    shareHeaders = ['Date','Present/Total','Present Members','Absent Members']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No meetings in this period.</div>`;
  } else if(w.register==='savings'){
    const rows = registerSavingsRows(from,to);
    shareHeaders = ['Date','Voucher','Member','Amount','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No savings deposits in this period.</div>`;
  } else if(w.register==='loan'){
    const rows = registerLoanRows(from,to);
    shareHeaders = ['Loan ID','Disbursed On','Member','Purpose','Principal','Rate','Outstanding','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No loans disbursed in this period.</div>`;
  } else if(w.register==='repayment'){
    const rows = registerRepaymentRows(from,to);
    shareHeaders = ['Date','Voucher','Member','Loan ID','Principal Repaid','Interest Repaid','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No repayments in this period.</div>`;
  } else if(w.register==='interest'){
    const rows = registerInterestRows(from,to);
    shareHeaders = ['Date','Voucher','Nature','Member','Amount','Narration']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No interest entries in this period.</div>`;
  } else if(w.register==='cashbook' || w.register==='bankbook' || w.register==='assets'){
    const code = w.register==='cashbook'?'CASH':(w.register==='bankbook'?'BANK':'OTHER_ASSETS');
    const {opening, closing, rows} = registerBookRows(code, from, to);
    shareHeaders = ['Date','Voucher','Particulars', w.register==='assets'?'Addition (Dr)':'Receipts (Dr)', w.register==='assets'?'Deduction (Cr)':'Payments (Cr)','Balance']; shareRows = rows;
    shareBefore = ['Opening Balance: '+rupee(opening)]; shareAfter = ['Closing Balance: '+rupee(closing)];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Opening Balance', rupee(opening))}${stat('Closing Balance', rupee(closing))}</div>`;
    bodyHtml += `<p><b>Opening Balance: ${rupee(opening)}</b></p>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No entries in this period.</div>`;
    bodyHtml += `<p><b>Closing Balance: ${rupee(closing)}</b></p>`;
    if(w.register==='assets') bodyHtml += `<p class="hint" style="margin-top:6px">Built from every posting against the "Other Assets" ledger head — an asset purchase debits it, a disposal/write-off credits it. For a register that also tracks each individual item (make, quantity, location), note those details in the transaction narration when posting the purchase/disposal.</p>`;
  } else if(w.register==='ledger'){
    const rows = registerLedgerRows(from,to);
    shareHeaders = ['Account','Opening','Debit (Period)','Credit (Period)','Closing'];
    shareRows = rows.map(r=>[r.label, rupee(r.opening), rupee(r.dr), rupee(r.cr), rupee(r.closing)]);
    bodyHtml += rows.length ? tbl(shareHeaders, rows.map(r=>[esc(r.label), rightCell(rupee(r.opening)), rightCell(rupee(r.dr)), rightCell(rupee(r.cr)), rightCell(rupee(r.closing))]))
      : `<div class="empty">No ledger movement in this period.</div>`;
  } else if(w.register==='passbook' || w.register==='memberledger'){
    const m = DB.members.find(x=>x.id===w.passMember);
    if(!m){ bodyHtml += `<div class="empty">No members yet.</div>`; }
    else {
      shareBefore.push(m.name+' ('+m.id+')');
      bodyHtml += `<p><b>${esc(m.name)} (${m.id})</b></p>`;
      if(w.register==='memberledger'){
        shareBefore.push('Savings Balance: '+rupee(memberSavingsBalance(m.id)), 'Loan Outstanding (All Loans): '+rupee(memberLoanOutstanding(m.id)));
        bodyHtml += `<div class="grid cols2 no-print">${stat('Savings Balance', rupee(memberSavingsBalance(m.id)))}${stat('Loan Outstanding (All Loans)', rupee(memberLoanOutstanding(m.id)))}</div>`;
      }
      const txns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.memberId===m.id && t.date>=from && t.date<=to).sort((a,b)=>a.date<b.date?-1:1);
      shareHeaders = ['Date','Voucher','Type','Loan ID','Debit','Credit','Amount','Narration'];
      shareRows = txns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,t.loanId||'—',accountLabel(t.debit),accountLabel(t.credit),rupee(t.amount),t.narration]);
      bodyHtml += txns.length ? tbl(shareHeaders, txns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,t.loanId||'—',accountLabel(t.debit),accountLabel(t.credit),rightCell(rupee(t.amount)),esc(t.narration)]))
        : `<div class="empty">No entries for this member in this period.</div>`;
    }
  } else if(w.register==='receiptspayments'){
    const rows = registerReceiptsPaymentsRows(from,to);
    const totals = registerReceiptsPaymentsTotals(from,to);
    shareHeaders = ['Date','Voucher','Particulars','Receipts','Payments']; shareRows = rows;
    shareAfter = ['Total Receipts: '+rupee(totals.receipts), 'Total Payments: '+rupee(totals.payments)];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Total Receipts', rupee(totals.receipts))}${stat('Total Payments', rupee(totals.payments))}</div>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No receipts or payments in this period.</div>`;
    bodyHtml += `<p style="margin-top:8px"><b>Total Receipts: ${rupee(totals.receipts)} &nbsp; | &nbsp; Total Payments: ${rupee(totals.payments)}</b></p>`;
    bodyHtml += `<p class="hint" style="margin-top:6px">A transfer between the SHG's own Cash, Bank and UPI accounts (e.g. cash deposited into the bank) is excluded here — it is neither a receipt from, nor a payment to, an outside party.</p>`;
  } else if(w.register==='incomeexpenditure'){
    const ie = incomeExpenditureLines(from,to);
    shareBefore = ie.incomeLines.map(x=>'By '+x.label+': '+rupee(x.amt))
      .concat(ie.expenseLines.map(x=>'To '+x.label+': '+rupee(x.amt)))
      .concat([(ie.surplus>=0?'Excess of Income over Expenditure':'Excess of Expenditure over Income')+': '+rupee(Math.abs(ie.surplus))]);
    bodyHtml += `<p class="hint no-print">Shown in the classic Indian "T" (Dr/Cr) format commonly used for Not-for-Profit Organisations and Societies, as recommended in ICAI's guidance for NPO accounting.</p>`;
    bodyHtml += incomeExpenditureTableHTML(from,to);
  } else if(w.register==='trialbalance'){
    const tb = generateTrialBalance();
    shareHeaders = ['Account Head','Debit','Credit'];
    shareRows = tb.rows.map(r=>[r.label, r.dr?rupee(r.dr):'', r.cr?rupee(r.cr):'']).concat([['TOTAL', rupee(tb.totalDr), rupee(tb.totalCr)]]);
    shareAfter = [tb.diff===0 ? 'Trial Balance is matched. Total Debit = Total Credit.' : ('Trial Balance does NOT match. Difference: '+rupee(Math.abs(tb.diff)))];
    const rows = tb.rows.map(r=>[r.label, rightCell(r.dr?rupee(r.dr):''), rightCell(r.cr?rupee(r.cr):'')]);
    bodyHtml += tbl(shareHeaders, rows.concat([['<b>TOTAL</b>', rightCell('<b>'+rupee(tb.totalDr)+'</b>'), rightCell('<b>'+rupee(tb.totalCr)+'</b>')]]));
    bodyHtml += tb.diff===0 ? `<div class="msg ok" style="margin-top:10px">Trial Balance is matched. Total Debit = Total Credit.</div>` :
      `<div class="msg err" style="margin-top:10px">Trial Balance does NOT match. Difference: ${rupee(Math.abs(tb.diff))}.</div>`;
  } else if(w.register==='balancesheet'){
    const bs = balanceSheetData(to);
    shareBefore = ['Liabilities:'].concat(bs.liabRows.map(r=>'  '+r[0]+': '+rupee(r[1]))).concat(['  Total: '+rupee(bs.totalLiabilities)])
      .concat(['Assets:']).concat(bs.assetRows.map(r=>'  '+r[0]+': '+rupee(r[1]))).concat(['  Total: '+rupee(bs.totalAssets)]);
    bodyHtml += `<p class="hint no-print">Shown in the classic Indian "T" (Liabilities/Assets) format commonly used for Not-for-Profit Organisations and Societies, as recommended in ICAI's guidance for NPO accounting.</p>`;
    bodyHtml += balanceSheetTableHTML(to);
  } else if(w.register==='loancif'){
    const rows = registerLoanCIFRows(from,to);
    shareHeaders = ['Type','ID','Date','Member / Source','Principal / Amount','Rate','Outstanding','Status']; shareRows = rows;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No loans disbursed or CIF received in this period.</div>`;
  } else if(w.register==='actionpoints'){
    const rows = registerActionPointsRows();
    const openCount = (DB.actionPoints||[]).filter(a=>a.status!=='Completed').length;
    shareHeaders = ['Meeting Date','Action / Topic','Decision','Responsible','Target Date','Status']; shareRows = rows;
    shareAfter = ['Still Open: '+openCount+' of '+rows.length];
    bodyHtml += `<div class="grid cols2 no-print">${stat('Open Action Points', openCount)}${stat('Total Recorded', rows.length)}</div>`;
    bodyHtml += rows.length ? tbl(shareHeaders, rows) : `<div class="empty">No action points recorded yet — these are created automatically from a meeting's Minutes whenever a Decision Taken, Responsible Person or Target Date is filled in.</div>`;
  }
  bodyHtml += `</div>`;

  // Build the plain-text Share payload from whatever the branch above populated, so Share always
  // matches what's on screen (and in the Print/View Preview) exactly, for any register.
  let shareLines = [(DB.profile.name||'SHG')+' — '+regLabel, periodLabel, ''];
  if(shareBefore.length) shareLines = shareLines.concat(shareBefore, ['']);
  if(shareHeaders && shareRows) shareLines.push(shareRows.length ? registerRowsToPlainText(shareHeaders, shareRows) : '(No entries for this selection.)');
  if(shareAfter.length) shareLines = shareLines.concat([''], shareAfter);
  window.__registerShareText = shareLines.join('\n');
  window.__registerShareTitle = (DB.profile.name||'SHG')+' — '+regLabel;
  window.__registerBodyHtml = bodyHtml;

  html += bodyHtml;
  return html;
}

/* ============================================================ MEMBER STATEMENT */
function viewMemberStatement(){
  let html = `<div class="section-title"><h2>Member Statement</h2></div>`;
  html += `<div class="card"><label>Select Member</label><select id="msMember" onchange="render()" style="max-width:340px">${DB.members.map(m=>`<option value="${m.id}">${esc(m.name)}${m.status==='Deleted'?' (Deleted — kept for reference)':''}</option>`).join('')}</select></div>`;
  if(!DB.members.length){ html += `<div class="card"><div class="empty">No members yet.</div></div>`; return html; }
  const sel = document.getElementById && document.getElementById('msMember') ? document.getElementById('msMember').value : DB.members[0].id;
  const m = DB.members.find(x=>x.id===sel) || DB.members[0];
  const memberLoans = DB.loans.filter(l=>l.memberId===m.id);
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>${esc(m.name)}</h3></div>
    <div class="grid cols4">
    ${stat('Savings Balance', rupee(memberSavingsBalance(m.id)))}
    ${stat('Loan Outstanding (All Loans)', rupee(memberLoanOutstanding(m.id)))}
    ${stat('Date of Joining', fmtDate(m.doj))}
    ${stat('Status', m.status)}
  </div></div>`;
  if(memberLoans.length){
    html += `<div class="card"><h3>Loans</h3>${tbl(['Loan ID','Purpose','Principal','O/S','Status'],
      memberLoans.map(l=>[l.id, esc(l.purpose||'—'), rightCell(rupee(l.principal)), rightCell(rupee(loanOutstanding(l.id).principal)),
        badge(l.status, l.status==='Closed'?'grey':'green')]))}</div>`;
  }
  const loanFilter = window.__msLoanFilter || 'all';
  let allTxns = DB.transactions.filter(t=>t.memberId===m.id).sort((a,b)=>a.date<b.date?-1:1);
  // Two separate passbook-style statements, per the member's own request: one for Savings
  // (deposits/withdrawals into Member Savings), one for Loans (disbursement/principal/interest
  // against Member Loans) — rather than one combined mixed list.
  let savingsTxns = allTxns.filter(t=>t.debit==='MEMBER_SAVINGS'||t.credit==='MEMBER_SAVINGS');
  let loanTxns = allTxns.filter(t=>t.loanId || t.debit==='MEMBER_LOANS' || t.credit==='MEMBER_LOANS');
  const otherTxns = allTxns.filter(t=>!savingsTxns.includes(t) && !loanTxns.includes(t));
  if(memberLoans.length>1){
    html += `<div class="card"><label>Filter Loan Statement by Loan</label><select id="msLoanFilter" onchange="window.__msLoanFilter=this.value; render();" style="max-width:280px">
      <option value="all" ${loanFilter==='all'?'selected':''}>All Loans</option>
      ${memberLoans.map(l=>`<option value="${l.id}" ${loanFilter===l.id?'selected':''}>${l.id} — ${esc(l.purpose||'')}</option>`).join('')}
    </select></div>`;
  }
  if(memberLoans.length>1 && loanFilter!=='all') loanTxns = loanTxns.filter(t=>t.loanId===loanFilter);
  let savRunning = 0;
  const savRows = savingsTxns.map(t=>{
    const isCr = t.credit==='MEMBER_SAVINGS';
    savRunning = Math.round((savRunning+(isCr?t.amount:-t.amount))*100)/100;
    return [fmtDate(t.date), t.voucherNo, t.type, isCr?rightCell(rupee(t.amount)):'—', !isCr?rightCell(rupee(t.amount)):'—', rightCell(rupee(savRunning)), esc(t.narration)];
  });
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>Savings Statement — ${esc(m.name)}</h3><button class="btn secondary small" onclick="shareMemberSavingsStatement('${m.id}')">Share</button></div>
    ${savRows.length?tbl(['Date','Voucher','Type','Deposit','Withdrawal','Balance','Narration'], savRows):`<div class="empty">No savings transactions for this member.</div>`}</div>`;
  let loanRunning = 0;
  const loanRows = loanTxns.map(t=>{
    let delta = 0;
    if(t.debit==='MEMBER_LOANS') delta = t.amount; // disbursement — increases outstanding
    else if(t.credit==='MEMBER_LOANS') delta = -t.amount; // principal repayment — decreases outstanding
    loanRunning = Math.round((loanRunning+delta)*100)/100;
    return [fmtDate(t.date), t.voucherNo, t.type, t.loanId||'—', t.debit==='MEMBER_LOANS'?rightCell(rupee(t.amount)):'—',
      t.credit==='MEMBER_LOANS'?rightCell(rupee(t.amount)):'—', t.credit==='INTEREST_INCOME'?rightCell(rupee(t.amount)):'—',
      rightCell(rupee(loanRunning)), esc(t.narration)];
  });
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>Loan Statement — ${esc(m.name)}</h3><button class="btn secondary small" onclick="shareMemberLoanStatement('${m.id}')">Share</button></div>
    ${loanRows.length?tbl(['Date','Voucher','Type','Loan ID','Disbursed','Principal Paid','Interest Paid','Outstanding','Narration'], loanRows):`<div class="empty">No loan transactions for this member.</div>`}</div>`;
  if(otherTxns.length){
    html += `<div class="card"><h3>Other (Fine/Penalty, etc.) — ${esc(m.name)}</h3>${tbl(['Date','Voucher','Type','Debit','Credit','Amount','Narration'],
      otherTxns.map(t=>[fmtDate(t.date),t.voucherNo,t.type,accountLabel(t.debit),accountLabel(t.credit),rightCell(rupee(t.amount)),esc(t.narration)]))}</div>`;
  }
  window.__memberSavingsStatementShareText = memberSavingsStatementText(m.id);
  window.__memberLoanStatementShareText = memberLoanStatementText(m.id);
  return html;
}
function shareMemberSavingsStatement(){ shareText((DB.profile.name||'SHG')+' — Savings Statement', window.__memberSavingsStatementShareText||'Not generated yet.'); }
function shareMemberLoanStatement(){ shareText((DB.profile.name||'SHG')+' — Loan Statement', window.__memberLoanStatementShareText||'Not generated yet.'); }
// Standalone (DOM-free) statement-text builders — used both by the single-member Member
// Statement screen above and by the bulk Monthly Statements screen below, so the exact same
// text a member sees on screen is what actually gets shared, in either place.
function memberStatementTxnGroups(memberId){
  const allTxns = DB.transactions.filter(t=>t.memberId===memberId && !t.reversed && !t.reversalOf).sort((a,b)=>a.date<b.date?-1:1);
  const savingsTxns = allTxns.filter(t=>t.debit==='MEMBER_SAVINGS'||t.credit==='MEMBER_SAVINGS');
  const loanTxns = allTxns.filter(t=>t.loanId || t.debit==='MEMBER_LOANS' || t.credit==='MEMBER_LOANS');
  return {allTxns, savingsTxns, loanTxns};
}
function memberSavingsStatementText(memberId){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return '';
  const {savingsTxns} = memberStatementTxnGroups(memberId);
  const lines = [(DB.profile.name||'SHG')+' — Savings Statement', m.name+' ('+m.id+')', 'As on '+fmtDate(todayStr()), '',
    'Savings Balance: '+rupee(memberSavingsBalance(memberId)), '', 'Transactions:'];
  savingsTxns.slice(-20).forEach(t=>lines.push('  '+fmtDate(t.date)+' — '+t.type+' — '+rupee(t.amount)));
  return lines.join('\n');
}
function memberLoanStatementText(memberId){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return '';
  const memberLoans = DB.loans.filter(l=>l.memberId===memberId);
  const {loanTxns} = memberStatementTxnGroups(memberId);
  const lines = [(DB.profile.name||'SHG')+' — Loan Statement', m.name+' ('+m.id+')', 'As on '+fmtDate(todayStr()), '',
    'Loan Outstanding (All Loans): '+rupee(memberLoanOutstanding(memberId)), ''];
  if(memberLoans.length){ lines.push('Loans:'); memberLoans.forEach(l=>lines.push('  '+l.id+' — '+(l.purpose||'')+' — Principal '+rupee(l.principal)+' — O/S '+rupee(loanOutstanding(l.id).principal)+' — '+l.status)); lines.push(''); }
  lines.push('Transactions:');
  loanTxns.slice(-20).forEach(t=>lines.push('  '+fmtDate(t.date)+' — '+t.type+(t.loanId?(' ('+t.loanId+')'):'')+' — '+rupee(t.amount)));
  return lines.join('\n');
}
// One combined message (Savings section + Loan section) — used for the Monthly Statements bulk
// send, so a member gets ONE WhatsApp message / ONE email covering both, rather than two.
function memberCombinedStatementText(memberId){
  return memberSavingsStatementText(memberId) + '\n\n— — — — —\n\n' + memberLoanStatementText(memberId);
}

/* ============================================================ STATEMENT EXTRACT (any Member OR any ledger Head, for any date range) */
// One general-purpose statement generator: pick either a Member (their own combined
// savings+loan+fine transaction history) or any ledger Head/account (Cash, Bank, a specific
// expense head, Interest Income, etc.), pick a From/To date, and get an Opening Balance
// (computed from everything posted before "from"), the transactions within the period with a
// running balance, and a Closing Balance — the same shape as a bank passbook statement.
function statementExtractUI(){
  if(!window.__stmtUI) window.__stmtUI = { kind:'member', memberId:'', head:'', from: fyStart(), to: todayStr(), fy:'' };
  return window.__stmtUI;
}
function updateStatementExtractField(field, val){ statementExtractUI()[field] = val; render(); }
// Financial-year quick-select for "year-wise statement" — lists every FY from the SHG's earliest
// posted transaction through the current FY, using the profile's own Financial Year Start (default
// 1-April), so a member/head statement for a whole year can be pulled up in one click.
function fyBoundsForStartYear(y){
  const [mm,dd] = (DB.profile.financialYearStart||'04-01').split('-').map(Number);
  const from = `${y}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
  const endDate = new Date(y+1, mm-1, dd); endDate.setDate(endDate.getDate()-1);
  const to = endDate.toISOString().slice(0,10);
  return { from, to };
}
function fyStartYearOf(dateStr){
  const [mm,dd] = (DB.profile.financialYearStart||'04-01').split('-').map(Number);
  const d = new Date(dateStr+'T00:00:00');
  const fyThis = new Date(d.getFullYear(), mm-1, dd);
  return d < fyThis ? d.getFullYear()-1 : d.getFullYear();
}
function financialYearsAvailable(){
  const dates = DB.transactions.map(t=>t.date).filter(Boolean);
  dates.push(todayStr());
  const years = dates.map(fyStartYearOf);
  const minY = Math.min(...years), maxY = Math.max(...years);
  const out = [];
  for(let y=maxY; y>=minY; y--){
    const {from,to} = fyBoundsForStartYear(y);
    out.push({ value:String(y), label:'FY '+y+'-'+String(y+1).slice(2), from, to });
  }
  return out;
}
function updateStatementExtractFY(val){
  const u = statementExtractUI();
  u.fy = val;
  if(val){ const found = financialYearsAvailable().find(y=>y.value===val); if(found){ u.from = found.from; u.to = found.to; } }
  render();
}
// Manual date edits clear the FY quick-select (a hand-picked range is no longer "the whole FY").
function updateStatementExtractDate(field, val){ const u = statementExtractUI(); u[field] = val; u.fy = ''; render(); }
function computeStatementExtract(){
  const u = statementExtractUI();
  const codes = allLedgerCodes();
  let subjectLabel = '', filterFn = null, normalDebit = true;
  if(u.kind==='member'){
    const memberId = u.memberId || (DB.members[0] && DB.members[0].id) || '';
    const m = DB.members.find(x=>x.id===memberId);
    subjectLabel = m ? m.name+' ('+m.id+')' : '—';
    filterFn = t=>t.memberId===memberId;
    normalDebit = false; // shown as a passbook — receipts (savings in, loan disbursed) increase what the SHG owes/lent; kept simple as Dr=debit side, Cr=credit side below, not a signed "balance" concept for a member
  } else {
    const head = u.head || codes[0];
    subjectLabel = accountLabel(head);
    filterFn = t=>t.debit===head||t.credit===head;
    normalDebit = (accountType(head)==='asset'||accountType(head)==='expense');
  }
  const allTxns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && filterFn(t)).sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:0));
  const before = allTxns.filter(t=>t.date<u.from);
  const within = allTxns.filter(t=>t.date>=u.from && t.date<=u.to);
  let opening = 0;
  if(u.kind==='head'){
    before.forEach(t=>{ const isDr = t.debit===u.head; opening += normalDebit ? (isDr?t.amount:-t.amount) : (isDr?-t.amount:t.amount); });
  } else {
    // For a member, "opening" is simply net Dr-Cr of everything before the period, using the
    // SHG's own books convention: money the member paid IN (credit side, e.g. MEMBER_SAVINGS
    // credited, or MEMBER_LOANS credited on repayment) net of money paid OUT to them (debit side,
    // e.g. Disbursement debiting MEMBER_LOANS). This mirrors a passbook running balance.
    before.forEach(t=>{ const isCr = t.credit==='MEMBER_SAVINGS'||t.credit==='MEMBER_LOANS'; opening += isCr ? t.amount : -t.amount; });
  }
  opening = Math.round(opening*100)/100;
  let running = opening;
  const rows = within.map(t=>{
    let delta;
    if(u.kind==='head'){ const isDr = t.debit===u.head; delta = normalDebit ? (isDr?t.amount:-t.amount) : (isDr?-t.amount:t.amount); }
    else { const isCr = t.credit==='MEMBER_SAVINGS'||t.credit==='MEMBER_LOANS'; delta = isCr ? t.amount : -t.amount; }
    running = Math.round((running+delta)*100)/100;
    return { date:t.date, voucherNo:t.voucherNo, type:t.type, narration:t.narration, debit:t.debit, credit:t.credit, amount:t.amount, balance: running };
  });
  const closing = rows.length ? rows[rows.length-1].balance : opening;
  return { u, subjectLabel, opening, rows, closing };
}
function viewStatementExtract(){
  const u = statementExtractUI();
  let html = `<div class="section-title"><h2>Statement Extract</h2></div>`;
  html += `<div class="msg info">Extract a statement for any Member (their combined savings/loan/fine history) or for any ledger Head (Cash, Bank, a specific expense head, Interest Income, etc.) over any date range — with an automatically computed Opening Balance, period transactions, and Closing Balance, like a passbook.</div>`;
  const codes = allLedgerCodes();
  html += `<div class="card"><div class="row">
    <div class="field"><label>Statement For</label><select onchange="updateStatementExtractField('kind', this.value)">
      <option value="member" ${u.kind==='member'?'selected':''}>A Member</option>
      <option value="head" ${u.kind==='head'?'selected':''}>A Ledger Head / Account</option>
    </select></div>
    ${u.kind==='member' ?
      `<div class="field"><label>Member</label><select onchange="updateStatementExtractField('memberId', this.value)">${DB.members.map(m=>`<option value="${m.id}" ${(u.memberId||DB.members[0]&&DB.members[0].id)===m.id?'selected':''}>${esc(m.name)}${m.status==='Deleted'?' (Deleted)':''}</option>`).join('')}</select></div>` :
      `<div class="field"><label>Ledger Head</label><select onchange="updateStatementExtractField('head', this.value)">${codes.map(c=>`<option value="${c}" ${(u.head||codes[0])===c?'selected':''}>${accountLabel(c)}</option>`).join('')}</select></div>`}
    <div class="field"><label>Financial Year (quick-select)</label><select onchange="updateStatementExtractFY(this.value)">
      <option value="">Custom range</option>
      ${financialYearsAvailable().map(y=>`<option value="${y.value}" ${u.fy===y.value?'selected':''}>${y.label}</option>`).join('')}
    </select></div>
    <div class="field"><label>From</label><input type="date" value="${u.from}" onchange="updateStatementExtractDate('from', this.value)"></div>
    <div class="field"><label>To</label><input type="date" value="${u.to}" onchange="updateStatementExtractDate('to', this.value)"></div>
  </div></div>`;
  if(u.kind==='member' && !DB.members.length){ html += `<div class="card"><div class="empty">No members yet.</div></div>`; return html; }

  const g = computeStatementExtract();
  html += `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>Statement — ${esc(g.subjectLabel)} — ${fmtDate(g.u.from)} to ${fmtDate(g.u.to)}</p></div>`;
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>${esc(g.subjectLabel)}</h3><button class="btn secondary small" onclick="shareStatementExtract()">Share</button> <button class="btn secondary small" onclick="window.print()">🖨 Print</button></div>
    <div class="grid cols3">${stat('Opening Balance', rupee(g.opening))}${stat('Transactions in Period', g.rows.length)}${stat('Closing Balance', '<b>'+rupee(g.closing)+'</b>')}</div>
  </div>`;
  html += `<div class="card"><h3>Transactions — ${fmtDate(g.u.from)} to ${fmtDate(g.u.to)}</h3>${g.rows.length ? tbl(['Date','Voucher','Type','Debit A/c','Credit A/c','Amount','Running Balance'],
    g.rows.map(r=>[fmtDate(r.date), r.voucherNo, r.type, accountLabel(r.debit), accountLabel(r.credit), rightCell(rupee(r.amount)), rightCell(rupee(r.balance))])) : `<div class="empty">No transactions in this period.</div>`}</div>`;

  const lines = [(DB.profile.name||'SHG')+' — Statement', g.subjectLabel, fmtDate(g.u.from)+' to '+fmtDate(g.u.to), '',
    'Opening Balance: '+rupee(g.opening), 'Closing Balance: '+rupee(g.closing), '', 'Transactions:'];
  g.rows.forEach(r=>lines.push('  '+fmtDate(r.date)+' — '+r.type+' — '+rupee(r.amount)+' — Bal '+rupee(r.balance)));
  window.__statementExtractShareText = lines.join('\n');
  return html;
}
function shareStatementExtract(){ shareText((DB.profile.name||'SHG')+' — Statement', window.__statementExtractShareText||'Not generated yet.'); }

/* ============================================================ BACKUP & RESTORE */
// Most browsers give localStorage a ~5MB-per-origin quota (this is a practical, widely-used
// figure — there is no standard JS API to read the actual quota), which is what this app relies
// on entirely for its data (offline-first, no backend). This estimates how much of that budget
// this app's own saved data is currently using, so a group approaching the limit gets a warning
// well before a save could ever silently fail.
const LS_QUOTA_ESTIMATE_BYTES = 5*1024*1024;
function storageUsageInfo(){
  let usedBytes = 0;
  try{
    const raw = localStorage.getItem(LS_KEY);
    usedBytes = raw ? (raw.length*2) : 0; // JS strings are UTF-16 internally — 2 bytes/char is the standard estimate used for localStorage quota
  }catch(e){ usedBytes = 0; }
  const totalBytes = LS_QUOTA_ESTIMATE_BYTES;
  const remainingBytes = Math.max(0, totalBytes-usedBytes);
  const usedPct = Math.min(100, Math.round((usedBytes/totalBytes)*1000)/10);
  return { usedBytes, totalBytes, remainingBytes, usedPct };
}
function formatBytes(n){
  if(n<1024) return n+' B';
  if(n<1024*1024) return (n/1024).toFixed(1)+' KB';
  return (n/(1024*1024)).toFixed(2)+' MB';
}
/* ============================================================ BULK DATA IMPORT (CSV/Excel)
   Lets an SHG bring its existing paper/Excel records into the app in bulk instead of typing
   every member and historical entry in one at a time — the "posting of existing data by
   uploading" requirement. Two templates are provided, each downloadable as a .csv file that
   opens directly in Excel (or Google Sheets) for editing and re-saving as CSV:
     1. Members — bulk-creates member records (same fields as Add Member).
     2. Transactions/Journal — bulk-posts historical ledger entries through the SAME postTxn()
        used everywhere else in the app, so double-entry integrity, Trial Balance and Data
        Quality checks all apply exactly as they would to entries made one at a time. This is
        deliberately NOT a separate/parallel data-loading path — it is the ordinary posting
        engine, just looped over many rows.
   Every import previews parsed rows with per-row validation BEFORE anything is committed, so
   a bad file can be fixed and re-uploaded without partial, hard-to-undo damage. */
function bulkImportUI(){
  if(!window.__bulkImportUI) window.__bulkImportUI = { members:null, txns:null };
  return window.__bulkImportUI;
}
// Minimal CSV parser: handles quoted fields (with embedded commas, newlines and "" escapes),
// which a plain String.split(',') cannot. Returns an array of rows, each an array of cell strings.
function parseCSV(text){
  const rows = []; let row = []; let field = ''; let inQuotes = false;
  const s = String(text||'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
  for(let i=0;i<s.length;i++){
    const c = s[i];
    if(inQuotes){
      if(c==='"'){ if(s[i+1]==='"'){ field+='"'; i++; } else { inQuotes=false; } }
      else field += c;
    } else {
      if(c==='"') inQuotes = true;
      else if(c===','){ row.push(field); field=''; }
      else if(c==='\n'){ row.push(field); rows.push(row); row=[]; field=''; }
      else field += c;
    }
  }
  if(field.length || row.length){ row.push(field); rows.push(row); }
  return rows.filter(r => !(r.length===1 && r[0].trim()===''));
}
function csvRowsToObjects(rows){
  if(!rows.length) return [];
  const headers = rows[0].map(h=>h.trim());
  return rows.slice(1).map(r => { const o={}; headers.forEach((h,i)=> o[h] = (r[i]!==undefined?r[i]:'').trim()); return o; });
}
function downloadMembersImportTemplate(){
  downloadFile('members_import_template.csv', toCSV(
    ['Name','Gender','Relation','FatherHusband','Mobile','Email','Village','DOJ','Status','Occupation','Nominee','BankAccno','BankIfsc'],
    [['Sunita Devi','Female','W/o','Ram Lal','9876543210','sunita.devi@example.com','Rampur','2025-04-01','Active','Agriculture','Geeta Devi','','']]
  ));
}
function downloadTransactionsImportTemplate(){
  downloadFile('transactions_import_template.csv', toCSV(
    ['Date','Type','DebitAccount','CreditAccount','Amount','MemberName','Narration'],
    [['2025-04-05','Journal','CASH','MEMBER_SAVINGS','100','Sunita Devi','Opening savings balance brought forward']]
  ));
}
function bulkImportMembersFile(){
  const inp = document.getElementById('bulkImportMembersFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI();
    const seenInFile = [];
    u.members = objs.map(o=>{
      const errors = [];
      if(!o.Name) errors.push('Name is required');
      const gender = ['Male','Female'].includes(o.Gender) ? o.Gender : 'Female';
      const relation = ['W/o','D/o','S/o'].includes(o.Relation) ? o.Relation : 'W/o';
      const status = ['Active','Inactive','Exited'].includes(o.Status) ? o.Status : 'Active';
      const doj = /^\d{4}-\d{2}-\d{2}$/.test(o.DOJ) ? o.DOJ : todayStr();
      const nameKey = String(o.Name||'').trim().toLowerCase(); const fhKey = String(o.FatherHusband||'').trim().toLowerCase();
      const dupExisting = DB.members.some(x=>x.name.trim().toLowerCase()===nameKey && x.fatherHusband.trim().toLowerCase()===fhKey);
      const dupInFile = seenInFile.some(k=>k[0]===nameKey && k[1]===fhKey);
      if(dupExisting || dupInFile) errors.push('Possible duplicate '+(dupInFile?'within this file':'of an existing member')+' (same name & relation name)');
      seenInFile.push([nameKey, fhKey]);
      return { name:o.Name||'', gender, relation, fatherHusband:o.FatherHusband||'', mobile:o.Mobile||'', email:o.Email||'', village:o.Village||'',
        doj, status, occupation:o.Occupation||'', nominee:o.Nominee||'', bankAccno:o.BankAccno||'', bankIfsc:o.BankIfsc||'', errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportMembers(){
  const u = bulkImportUI();
  if(!u.members || !u.members.length){ return; }
  let added=0, skippedError=0, skippedCap=0;
  u.members.forEach(m=>{
    if(m.errors.length){ skippedError++; return; }
    if(activeMembers().length>=SHG_MAX_MEMBERS && (m.status==='Active')){ skippedCap++; return; }
    const {errors, ...rec} = m;
    const newId = nextId('MEM');
    DB.members.push(Object.assign({id:newId}, rec));
    added++;
  });
  logAudit('BULK_IMPORT_MEMBERS', added+' member(s) imported from CSV; '+skippedError+' skipped (validation errors); '+skippedCap+' skipped (would exceed the '+SHG_MAX_MEMBERS+'-member cap)');
  let msg = added+' member(s) imported.';
  if(skippedError) msg += ' '+skippedError+' row(s) skipped due to errors.';
  if(skippedCap) msg += ' '+skippedCap+' row(s) skipped — would exceed the maximum of '+SHG_MAX_MEMBERS+' active members.';
  flash((skippedError||skippedCap)?'error':'ok', msg);
  u.members = null;
  render();
}
function bulkImportTransactionsFile(){
  const inp = document.getElementById('bulkImportTxnFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI();
    u.txns = objs.map(o=>{
      const errors = [];
      if(!/^\d{4}-\d{2}-\d{2}$/.test(o.Date||'')) errors.push('Date must be YYYY-MM-DD');
      const debit = (o.DebitAccount||'').trim(); const credit = (o.CreditAccount||'').trim();
      if(!ACCOUNTS[debit] && !debit.startsWith('EXP_')) errors.push('Unknown Debit Account: '+debit);
      if(!ACCOUNTS[credit] && !credit.startsWith('EXP_')) errors.push('Unknown Credit Account: '+credit);
      if(debit && credit && debit===credit) errors.push('Debit and Credit Account must differ');
      const amount = parseFloat(o.Amount);
      if(!amount || amount<=0) errors.push('Amount must be a positive number');
      let memberId = '';
      if(o.MemberName){
        const mm = DB.members.find(x=>x.name.trim().toLowerCase()===o.MemberName.trim().toLowerCase());
        if(mm) memberId = mm.id; else errors.push('Member "'+o.MemberName+'" not found — leave MemberName blank if this entry is not member-specific');
      }
      return { date:o.Date||'', type:o.Type||'Journal', debit, credit, amount, memberId, memberName:o.MemberName||'', narration:o.Narration||'', errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportTransactions(){
  const u = bulkImportUI();
  if(!u.txns || !u.txns.length){ return; }
  let posted=0, skipped=0; const failReasons=[];
  u.txns.forEach(t=>{
    if(t.errors.length){ skipped++; return; }
    try{
      postTxn({date:t.date, type:t.type, debit:t.debit, credit:t.credit, amount:t.amount, memberId:t.memberId, narration:t.narration||'Bulk import'});
      posted++;
    }catch(e){ skipped++; failReasons.push(t.date+' '+t.debit+'/'+t.credit+': '+e.message); }
  });
  const tb = generateTrialBalance();
  logAudit('BULK_IMPORT_TRANSACTIONS', posted+' transaction(s) imported from CSV; '+skipped+' skipped'+(failReasons.length?(' ('+failReasons.join('; ')+')'):''));
  let msg = posted+' transaction(s) posted.'+(skipped?(' '+skipped+' row(s) skipped due to errors.'):'');
  if(tb.diff!==0) msg += ' Note: Trial Balance now shows a difference of '+rupee(Math.abs(tb.diff))+' — check Data Quality.';
  flash((skipped||tb.diff!==0)?'error':'ok', msg);
  u.txns = null;
  render();
}
/* ---- Migration of an ALREADY-RUNNING SHG: opening savings per member + existing (part-repaid) loans ----
   Most SHGs adopting this app have been running for years, so they need to bring in "where we stand
   today" rather than every historical meeting. Both imports below post through the ordinary
   postTxn() engine against SHG Fund/Capital (the same account Opening Cash/Bank is posted against),
   so Debit = Credit holds, the Trial Balance stays balanced and SHG Fund ends up equal to the
   group's true opening net worth (cash + bank + loans out − member savings − borrowings). They use
   their own transaction types ("Opening Savings", "Opening Loan") so they never get mistaken for a
   meeting's savings collection/disbursement and are never touched by the Opening Cash/Bank
   re-posting logic. Enter Opening Cash/Bank first in Settings. */
function downloadOpeningSavingsImportTemplate(){
  downloadFile('opening_savings_import_template.csv', toCSV(
    ['MemberName','SavingsBalance','AsOnDate'],
    [['Sunita Devi','4500','2026-09-30']]
  ));
}
function downloadExistingLoansImportTemplate(){
  downloadFile('existing_loans_import_template.csv', toCSV(
    ['LoanRef','MemberName','Purpose','DisbursementDate','Principal','InterestRate','Instalments','Frequency','InterestMethod','PrincipalRepaidTillDate','InterestPaidTillDate','AsOnDate'],
    [['L-101','Sunita Devi','Agriculture','2026-03-10','10000','12','10','Monthly','reducing','3000','450','2026-09-30']]
  ));
}
// Finds exactly one member by name (case-insensitive) — ambiguous or missing names are reported
// per row rather than guessed, so a balance can never land on the wrong person.
function bulkFindMemberByName(name){
  const key = String(name||'').trim().toLowerCase();
  if(!key) return {err:'MemberName is required'};
  const hits = DB.members.filter(x=>x.name.trim().toLowerCase()===key);
  if(!hits.length) return {err:'Member "'+name+'" not found — import Members first, spelled exactly the same'};
  if(hits.length>1) return {err:'More than one member is named "'+name+'" — make the names unique first'};
  return {m:hits[0]};
}
function bulkImportOpeningSavingsFile(){
  const inp = document.getElementById('bulkImportOpenSavFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI(); const seen = {};
    u.openSav = objs.map(o=>{
      const errors = [];
      const f = bulkFindMemberByName(o.MemberName); if(f.err) errors.push(f.err);
      const amount = Math.round((parseFloat(o.SavingsBalance)||0)*100)/100;
      if(!(amount>0)) errors.push('SavingsBalance must be a positive number');
      const date = o.AsOnDate||'';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('AsOnDate must be YYYY-MM-DD');
      else if(date>todayStr()) errors.push('AsOnDate cannot be in the future');
      if(f.m){
        if(seen[f.m.id]) errors.push('Member appears more than once in this file'); seen[f.m.id]=true;
        if(DB.transactions.some(t=>!t.reversed && !t.reversalOf && t.type==='Opening Savings' && t.memberId===f.m.id)) errors.push('Opening savings already imported for this member');
      }
      return { memberId:f.m?f.m.id:'', memberName:o.MemberName||'', amount, date, errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportOpeningSavings(){
  const u = bulkImportUI(); if(!u.openSav || !u.openSav.length) return;
  const snap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), seq:DB.seq };
  let posted=0, skipped=0; const reasons=[];
  try{
    u.openSav.forEach(r=>{
      if(r.errors.length){ skipped++; return; }
      const rowSnap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), seq:DB.seq };
      try{
        postTxn({date:r.date, type:'Opening Savings', debit:'SHG_FUND', credit:'MEMBER_SAVINGS', amount:r.amount, memberId:r.memberId, narration:'Opening savings balance brought forward (bulk import)'});
        posted++;
      }catch(e){ DB.transactions.length=rowSnap.txnLen; DB.auditLog=rowSnap.auditLog; DB.seq=rowSnap.seq; skipped++; reasons.push(r.memberName+': '+e.message); }
    });
    logAudit('BULK_IMPORT_OPENING_SAVINGS', posted+' member opening savings balance(s) imported; '+skipped+' skipped'+(reasons.length?(' ('+reasons.join('; ')+')'):''));
    saveDBOrThrow();
  }catch(e){
    DB.transactions.length=snap.txnLen; DB.auditLog=snap.auditLog; DB.seq=snap.seq;
    flash('error','Import could not be saved. Nothing was imported. ('+e.message+')'); u.openSav=null; render(); return;
  }
  flash(skipped?'error':'ok', posted+' opening savings balance(s) imported.'+(skipped?(' '+skipped+' row(s) skipped.'+(reasons.length?' '+reasons.join('; '):'')):''));
  u.openSav = null; render();
}
function bulkImportExistingLoansFile(){
  const inp = document.getElementById('bulkImportLoansFile');
  if(!inp.files.length){ alert('Choose a CSV file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    const objs = csvRowsToObjects(parseCSV(e.target.result));
    const u = bulkImportUI(); const seenKeys = [];
    u.loans = objs.map(o=>{
      const errors = [];
      const f = bulkFindMemberByName(o.MemberName); if(f.err) errors.push(f.err);
      const isDate = s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
      const disb = o.DisbursementDate||'', asOn = o.AsOnDate||'';
      if(!isDate(disb)) errors.push('DisbursementDate must be YYYY-MM-DD');
      if(!isDate(asOn)) errors.push('AsOnDate must be YYYY-MM-DD');
      else if(asOn>todayStr()) errors.push('AsOnDate cannot be in the future');
      if(isDate(disb) && isDate(asOn) && asOn<disb) errors.push('AsOnDate cannot be before DisbursementDate');
      const principal = Math.round((parseFloat(o.Principal)||0)*100)/100;
      if(!(principal>0)) errors.push('Principal must be a positive number');
      const rate = parseFloat(o.InterestRate);
      if(isNaN(rate) || rate<0 || rate>60) errors.push('InterestRate must be a number between 0 and 60');
      const inst = parseInt(o.Instalments,10);
      if(!(inst>=1 && inst<=360)) errors.push('Instalments must be a whole number of 1 or more');
      const frequency = ['Monthly','Weekly','Fortnightly'].find(x=>x.toLowerCase()===String(o.Frequency||'Monthly').trim().toLowerCase());
      if(!frequency) errors.push('Frequency must be Monthly, Weekly or Fortnightly');
      const interestMethod = String(o.InterestMethod||'reducing').trim().toLowerCase();
      if(!['flat','reducing'].includes(interestMethod)) errors.push('InterestMethod must be flat or reducing');
      const repaid = Math.round((parseFloat(o.PrincipalRepaidTillDate)||0)*100)/100;
      const intPaid = Math.round((parseFloat(o.InterestPaidTillDate)||0)*100)/100;
      if(repaid<0 || intPaid<0) errors.push('Repaid amounts cannot be negative');
      if(principal>0 && repaid>=principal) errors.push('Loan is already fully repaid — fully repaid loans need not be imported');
      if(f.m && isDate(disb)){
        const key = f.m.id+'|'+disb+'|'+principal;
        if(seenKeys.includes(key)) errors.push('Same loan appears twice in this file'); seenKeys.push(key);
        if(DB.loans.some(l=>l.memberId===f.m.id && l.disbursementDate===disb && Math.abs(l.principal-principal)<0.005)) errors.push('A loan with the same member, date and principal already exists');
      }
      return { legacyRef:o.LoanRef||'', memberId:f.m?f.m.id:'', memberName:o.MemberName||'', purpose:o.Purpose||'', disb, asOn, principal, rate, inst, frequency, interestMethod, repaid, intPaid, errors };
    });
    render();
  };
  reader.readAsText(inp.files[0]);
}
function commitBulkImportExistingLoans(){
  const u = bulkImportUI(); if(!u.loans || !u.loans.length) return;
  const snap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), loansLen:DB.loans.length, seq:DB.seq };
  let posted=0, skipped=0; const reasons=[];
  try{
    u.loans.forEach(r=>{
      if(r.errors.length){ skipped++; return; }
      const rowSnap = { txnLen:DB.transactions.length, auditLog:DB.auditLog.slice(), loansLen:DB.loans.length, seq:DB.seq };
      try{
        const loan = { id:nextId('LOAN'), memberId:r.memberId, purpose:r.purpose, sanctionDate:r.disb, disbursementDate:r.disb,
          principal:r.principal, interestRate:r.rate, instalments:r.inst, frequency:r.frequency, interestMethod:r.interestMethod,
          status:'Active', nextDueDate:'', legacyRef:r.legacyRef, importedOpening:true };
        DB.loans.push(loan);
        const base = {date:r.asOn, type:'Opening Loan', memberId:r.memberId, loanId:loan.id};
        postTxn(Object.assign({}, base, {debit:'MEMBER_LOANS', credit:'SHG_FUND', amount:r.principal, narration:'Existing loan brought forward — original principal'+(r.legacyRef?(' (Ref '+r.legacyRef+')'):'')+' (bulk import)'}));
        if(r.repaid>0) postTxn(Object.assign({}, base, {debit:'SHG_FUND', credit:'MEMBER_LOANS', amount:r.repaid, narration:'Existing loan brought forward — principal repaid till '+r.asOn+' (bulk import)'}));
        if(r.intPaid>0) postTxn(Object.assign({}, base, {debit:'SHG_FUND', credit:'INTEREST_INCOME', amount:r.intPaid, narration:'Existing loan brought forward — interest paid till '+r.asOn+' (bulk import)'}));
        const nxt = generateLoanSchedule(loan.id, r.asOn).find(s=>s.status!=='Paid');
        loan.nextDueDate = nxt ? nxt.dueDate : '';
        logAudit('BULK_IMPORT_LOAN', loan.id+' ('+r.memberName+') imported — principal '+rupee(r.principal)+', repaid '+rupee(r.repaid)+', outstanding '+rupee(r.principal-r.repaid));
        posted++;
      }catch(e){ DB.transactions.length=rowSnap.txnLen; DB.auditLog=rowSnap.auditLog; DB.loans.length=rowSnap.loansLen; DB.seq=rowSnap.seq; skipped++; reasons.push(r.memberName+': '+e.message); }
    });
    logAudit('BULK_IMPORT_LOANS', posted+' existing loan(s) imported; '+skipped+' skipped'+(reasons.length?(' ('+reasons.join('; ')+')'):''));
    saveDBOrThrow();
  }catch(e){
    DB.transactions.length=snap.txnLen; DB.auditLog=snap.auditLog; DB.loans.length=snap.loansLen; DB.seq=snap.seq;
    flash('error','Import could not be saved. Nothing was imported. ('+e.message+')'); u.loans=null; render(); return;
  }
  flash(skipped?'error':'ok', posted+' existing loan(s) imported.'+(skipped?(' '+skipped+' row(s) skipped.'+(reasons.length?' '+reasons.join('; '):'')):''));
  u.loans = null; render();
}
/* ---- Download-all templates + migration instructions (shared by Bulk Import screen, Help and Ask AI) ---- */
const MIGRATION_STEPS_EN = [
  'Set the SHG\'s Opening Cash / Bank balances in Settings first (the date should be your cut-off date).',
  'Members: download the Members template, fill one row per member from your register, save as CSV and upload. Use exact, unique names.',
  'Opening Savings: one row per member with the total savings accumulated as on the cut-off date (AsOnDate). MemberName must match the Members list exactly. A member can be imported only once.',
  'Existing Loans: one row per running loan with its ORIGINAL terms (disbursement date, principal, rate, instalments, frequency, method) plus principal and interest repaid till AsOnDate. Fully repaid loans need not be imported.',
  'Preview each file, fix any rows marked in red, then click Confirm Import. Nothing is saved until you confirm; rows with issues are skipped.',
  'Afterwards check Trial Balance and Data Quality Check, then start recording new meetings in the app from the cut-off date onwards. Do not re-enter old meetings.'
];
const MIGRATION_STEPS_HI = [
  'सबसे पहले सेटिंग्स में एसएचजी का प्रारंभिक नकद / बैंक शेष दर्ज करें (तिथि आपकी कट-ऑफ तिथि हो)।',
  'सदस्य: सदस्य टेम्पलेट डाउनलोड करें, रजिस्टर से हर सदस्य की एक पंक्ति भरें, CSV के रूप में सहेजें और अपलोड करें। सटीक और अद्वितीय नाम लिखें।',
  'प्रारंभिक बचत: हर सदस्य की एक पंक्ति, कट-ऑफ तिथि (AsOnDate) तक की कुल जमा बचत के साथ। MemberName सदस्य सूची से हूबहू मेल खाना चाहिए। एक सदस्य केवल एक बार आयात हो सकता है।',
  'मौजूदा ऋण: हर चालू ऋण की एक पंक्ति — मूल शर्तें (वितरण तिथि, मूलधन, ब्याज दर, किस्तें, आवृत्ति, पद्धति) और AsOnDate तक चुकाया गया मूलधन व ब्याज। पूरी तरह चुकाए ऋण आयात करना आवश्यक नहीं।',
  'हर फ़ाइल का पूर्वावलोकन देखें, लाल चिह्नित पंक्तियाँ सुधारें, फिर Confirm Import दबाएँ। पुष्टि तक कुछ सहेजा नहीं जाता; त्रुटि वाली पंक्तियाँ छोड़ दी जाती हैं।',
  'इसके बाद Trial Balance और Data Quality Check देखें, फिर कट-ऑफ तिथि के बाद की नई बैठकें ऐप में दर्ज करें। पुरानी बैठकें दोबारा दर्ज न करें।'
];
function migrationHelpTextEN(){ return 'To bring in an SHG that is already running, open Bulk Data Import (📥) from the left menu and follow these steps in order: '+MIGRATION_STEPS_EN.map((x,i)=>(i+1)+') '+x).join(' ')+' Use "Download all templates" there to get one Excel-openable file with a sheet per template plus an Instructions sheet, or the four CSV files.'; }
function migrationHelpTextHI(){ return 'पहले से चल रहे एसएचजी का डेटा लाने के लिए बाएँ मेनू से Bulk Data Import (📥) खोलें और इन चरणों को क्रम से करें: '+MIGRATION_STEPS_HI.map((x,i)=>(i+1)+') '+x).join(' ')+' वहाँ "Download all templates" से हर टेम्पलेट की अलग शीट और Instructions शीट वाली एक Excel-फ़ाइल, या चारों CSV फ़ाइलें प्राप्त करें।'; }
function importTemplateSheets(){
  return [
    {name:'Instructions', headers:['Step','What to do'], rows:MIGRATION_STEPS_EN.map((x,i)=>[String(i+1),x]).concat([['Note','Excel: after filling a sheet, use File > Save As > CSV (Comma delimited) for that sheet, then upload the .csv in the matching section. Dates must be YYYY-MM-DD. Delete the sample row before uploading.']])},
    {name:'1_Members', headers:['Name','Gender','Relation','FatherHusband','Mobile','Email','Village','DOJ','Status','Occupation','Nominee','BankAccno','BankIfsc'], rows:[['Sunita Devi','Female','W/o','Ram Lal','9876543210','sunita.devi@example.com','Rampur','2025-04-01','Active','Agriculture','Geeta Devi','','']]},
    {name:'2_Opening_Savings', headers:['MemberName','SavingsBalance','AsOnDate'], rows:[['Sunita Devi','4500','2026-09-30']]},
    {name:'3_Existing_Loans', headers:['LoanRef','MemberName','Purpose','DisbursementDate','Principal','InterestRate','Instalments','Frequency','InterestMethod','PrincipalRepaidTillDate','InterestPaidTillDate','AsOnDate'], rows:[['L-101','Sunita Devi','Agriculture','2026-03-10','10000','12','10','Monthly','reducing','3000','450','2026-09-30']]},
    {name:'4_Transactions', headers:['Date','Type','DebitAccount','CreditAccount','Amount','MemberName','Narration'], rows:[['2025-04-05','Journal','CASH','MEMBER_SAVINGS','100','Sunita Devi','Opening savings balance brought forward']]}
  ];
}
function importTemplatesToSpreadsheetXML(sheets){
  const x = v => String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  let out = '<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#DDEBF7" ss:Pattern="Solid"/></Style></Styles>\n';
  sheets.forEach(sh=>{
    out += '<Worksheet ss:Name="'+x(sh.name)+'"><Table>';
    out += '<Row>'+sh.headers.map(h=>'<Cell ss:StyleID="h"><Data ss:Type="String">'+x(h)+'</Data></Cell>').join('')+'</Row>';
    sh.rows.forEach(r=>{ out += '<Row>'+r.map(v=>'<Cell><Data ss:Type="String">'+x(v)+'</Data></Cell>').join('')+'</Row>'; });
    out += '</Table></Worksheet>\n';
  });
  return out+'</Workbook>';
}
function downloadAllImportTemplatesExcel(){
  downloadFile('SHG_Data_Upload_Templates.xls', importTemplatesToSpreadsheetXML(importTemplateSheets()), 'application/vnd.ms-excel');
}
function downloadAllImportTemplatesCSV(){
  downloadMembersImportTemplate();
  setTimeout(downloadOpeningSavingsImportTemplate, 400);
  setTimeout(downloadExistingLoansImportTemplate, 800);
  setTimeout(downloadTransactionsImportTemplate, 1200);
}
function migrationInstructionsHTML(){
  return `<ol style="margin:6px 0 0 18px;padding:0;font-size:13.5px;line-height:1.5">${MIGRATION_STEPS_EN.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>`;
}
function viewBulkImport(){
  const u = bulkImportUI();
  let html = `<div class="section-title"><h2>Bulk Data Import</h2></div>`;
  html += `<div class="msg info">Bring existing records in from Excel/CSV instead of typing every entry one at a time. Download a template below, fill it in Excel (save as CSV — Excel opens .csv files directly), then upload it here. Nothing is saved until you review the preview and click Confirm Import.</div>`;
  html += `<div class="card"><h3>Download all templates</h3>
    <div class="row"><button class="btn" onclick="downloadAllImportTemplatesExcel()">Download all (Excel file, one sheet per template)</button><button class="btn secondary" onclick="downloadAllImportTemplatesCSV()">Download all 4 CSV files</button></div>
    <details style="margin-top:10px" open><summary class="hint" style="cursor:pointer"><b>How to upload an existing SHG's data — step by step</b></summary>${migrationInstructionsHTML()}
    <p class="hint" style="margin-top:8px">The Excel file includes an Instructions sheet. The app reads only CSV: open a sheet in Excel and use Save As → CSV for each one before uploading. Dates are YYYY-MM-DD. Delete the sample row first.</p></details></div>`;

  html += `<div class="card"><h3>1. Members</h3>
    <p class="hint">Bulk-add members from your existing register. Same fields as Add Member. Subject to the ${SHG_MIN_MEMBERS}–${SHG_MAX_MEMBERS} member cap.</p>
    <div class="row"><button class="btn secondary" onclick="downloadMembersImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportMembersFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportMembersFile()">Preview File</button></div>`;
  if(u.members){
    const errCount = u.members.filter(m=>m.errors.length).length;
    html += tbl(['Name','Gender','Relation','Father/Husband','DOJ','Status','Issues'], u.members.map(m=>[
      esc(m.name), esc(m.gender), esc(m.relation), esc(m.fatherHusband), esc(m.doj), esc(m.status),
      m.errors.length ? badge(m.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.members.length} row(s) parsed — ${u.members.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportMembers()">Confirm Import (${u.members.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().members=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="msg info"><b>Migrating an SHG that is already running?</b> Do these in order: (1) Opening Cash / Bank in Settings, (2) Members, (3) Opening Savings, (4) Existing Loans. Together they bring the group's position as on a cut-off date into the books — you do not need to re-enter old meetings. Everything goes through the normal posting engine against SHG Fund/Capital, so the Trial Balance stays balanced. Interest already paid on imported loans is shown as interest income in the As-On month.</div>`;
  html += `<div class="card"><h3>2. Opening Savings Balance per Member</h3>
    <p class="hint">One row per member: the total savings she has accumulated as on the cut-off date (AsOnDate). MemberName must match the Members list exactly. A member can be imported only once.</p>
    <div class="row"><button class="btn secondary" onclick="downloadOpeningSavingsImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportOpenSavFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportOpeningSavingsFile()">Preview File</button></div>`;
  if(u.openSav){
    const errCount = u.openSav.filter(r=>r.errors.length).length;
    html += tbl(['Member','Savings Balance','As On','Issues'], u.openSav.map(r=>[
      esc(r.memberName), rightCell(r.amount?rupee(r.amount):'—'), esc(r.date),
      r.errors.length ? badge(r.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.openSav.length} row(s) parsed — ${u.openSav.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportOpeningSavings()">Confirm Import (${u.openSav.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().openSav=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="card"><h3>3. Existing Loans (part-repaid)</h3>
    <p class="hint">One row per running member loan, with its ORIGINAL terms plus how much principal and interest has been repaid up to AsOnDate. The app rebuilds the repayment schedule from the original disbursement date, so dues and arrears after the cut-off date are calculated correctly. Frequency: Monthly / Weekly / Fortnightly. InterestMethod: flat or reducing. LoanRef (your old register number) is optional. Fully repaid loans need not be imported.</p>
    <div class="row"><button class="btn secondary" onclick="downloadExistingLoansImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportLoansFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportExistingLoansFile()">Preview File</button></div>`;
  if(u.loans){
    const errCount = u.loans.filter(r=>r.errors.length).length;
    html += tbl(['Member','Ref','Disbursed','Principal','Repaid','Outstanding','As On','Issues'], u.loans.map(r=>[
      esc(r.memberName), esc(r.legacyRef||'—'), esc(r.disb), rightCell(r.principal?rupee(r.principal):'—'), rightCell(rupee(r.repaid)), rightCell(rupee(Math.max(0,r.principal-r.repaid))), esc(r.asOn),
      r.errors.length ? badge(r.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.loans.length} row(s) parsed — ${u.loans.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportExistingLoans()">Confirm Import (${u.loans.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().loans=null;render();">Cancel</button>`;
  }
  html += `</div>`;

  html += `<div class="card"><h3>4. Transactions / Journal (historical postings)</h3>
    <p class="hint">Bulk-post historical entries (opening savings, past deposits, fines, etc.) through the same double-entry posting engine used everywhere in this app — Trial Balance and Data Quality apply exactly as they would to entries made individually. MemberName is optional — leave it blank for entries that are not tied to one member.</p>
    <div class="row"><button class="btn secondary" onclick="downloadTransactionsImportTemplate()">Download Template (.csv)</button></div>
    <div class="row" style="margin-top:8px"><input type="file" id="bulkImportTxnFile" accept=".csv,text/csv"><button class="btn secondary" onclick="bulkImportTransactionsFile()">Preview File</button></div>`;
  if(u.txns){
    const errCount = u.txns.filter(t=>t.errors.length).length;
    html += tbl(['Date','Type','Debit','Credit','Amount','Member','Issues'], u.txns.map(t=>[
      esc(t.date), esc(t.type), esc(t.debit), esc(t.credit), rightCell(t.amount?rupee(t.amount):'—'), esc(t.memberName||'—'),
      t.errors.length ? badge(t.errors.join('; '),'red') : badge('OK','green')
    ]));
    html += `<p class="hint">${u.txns.length} row(s) parsed — ${u.txns.length-errCount} ready to import, ${errCount} with issues (will be skipped).</p>
      <button class="btn" onclick="commitBulkImportTransactions()">Confirm Import (${u.txns.length-errCount})</button>
      <button class="btn secondary" onclick="bulkImportUI().txns=null;render();">Cancel</button>`;
  }
  html += `<details style="margin-top:10px"><summary class="hint" style="cursor:pointer">Valid account codes for DebitAccount / CreditAccount</summary>
    ${tbl(['Code','Label'], allLedgerCodes().map(c=>[c, esc(accountLabel(c))]))}
  </details>`;
  html += `</div>`;
  return html;
}
function viewBackup(){
  let html = `<div class="section-title"><h2>Backup & Restore</h2></div>`;
  const bDays = daysSince(DB.settings.lastBackupAt);
  const su = storageUsageInfo();
  html += `<div class="card"><h3>Device Storage Used by this App</h3>
    <div class="grid cols3">
      ${stat('Total Storage (typical browser quota)', formatBytes(su.totalBytes))}
      ${stat("Used by this App's Data", formatBytes(su.usedBytes)+' ('+su.usedPct+'%)')}
      ${stat('Remaining', formatBytes(su.remainingBytes))}
    </div>
    <p class="hint" style="margin-top:8px">Browsers typically allow about 5MB of local storage per app/site — there is no way for a web app to read the exact figure your browser enforces, so this is an estimate against that common limit, not a guarantee. ${su.usedPct>=80?'<b>You are approaching the typical storage limit</b> — take a backup now and consider archiving older data.':'Well within the typical limit for now.'}</p>
  </div>`;
  html += `<div class="card"><h3>Export Full Backup</h3><p class="hint">Downloads a single JSON file containing all members, meetings, transactions, loans, CIF, grading history and settings.</p>
    <p class="hint">${DB.settings.lastBackupAt ? ('Last backup: '+fmtDate(DB.settings.lastBackupAt.slice(0,10))+' ('+bDays+' day(s) ago)') : 'No backup has been taken yet on this device.'}</p>
    <button class="btn" onclick="exportBackup();render();">Download Backup (.json)</button></div>`;
  html += `<div class="card"><h3>Restore from Backup</h3><p class="hint">Restoring replaces ALL current data on this device. Export a backup first if unsure.</p>
    <input type="file" id="restoreFile" accept="application/json">
    <button class="btn danger" style="margin-top:8px" onclick="restoreBackup()">Restore from File</button></div>`;
  html += `<div class="card"><h3>Import / Upload Additional Data (Merge)</h3><p class="hint">Adds members, loans, transactions, meetings, CIF, Revolving Fund and Bank Loan (TL/CC) entries from a JSON file to what's already here — existing data is kept, nothing is overwritten. Use this to bring in more test entries (e.g. an edited copy of a sample data file, or the file downloaded from Complete Sample Data below) without starting over. Records whose ID already exists are skipped, not duplicated.</p>
    <input type="file" id="importFile" accept="application/json">
    <button class="btn secondary" style="margin-top:8px" onclick="importMergeJSON()">Import &amp; Merge</button></div>`;
  html += `<div class="card"><h3>Sample Demo Data</h3><p class="hint">${DB.settings.demoDataLoaded ? 'Demo data is currently loaded in the app.' : 'Adds a clearly-labelled DEMO SHG with sample members, meetings, savings and loans so you can explore the app before entering real records.'}</p>
    ${DB.settings.demoDataLoaded ? `<button class="btn secondary danger" onclick="clearDemoData()">Clear Demo Data</button>` : `<button class="btn secondary" onclick="loadDemoData()">Load Sample Demo Data</button>`}</div>`;
  html += `<div class="card"><h3>Complete Sample Data (Learning — every field filled)</h3><p class="hint">${DB.settings.sampleDataLoaded ? 'Complete Sample Data is currently loaded in the app.' : 'A separate, fully-filled sample SHG (independent of the Sample Demo Data above): 15 members with every field completed, monthly meetings with agenda from 1-Apr-2025 to date, ₹100/member/month savings, member loans with repayments, a Revolving Fund receipt (₹20,000), a CIF tranche (₹1,50,000) and BOTH a Term Loan and a Cash Credit facility borrowed by the SHG — clearly tagged internally as SAMPLE.'}</p>
    <div class="row">
      ${DB.settings.sampleDataLoaded ? `<button class="btn secondary danger" onclick="clearSampleData()">Clear Sample Data</button>` : `<button class="btn secondary" onclick="loadCompleteSampleData()">Load Complete Sample Data</button>`}
      <button class="btn secondary" onclick="downloadSampleDataJSON()">Download Sample Data (.json)</button>
    </div>
    <p class="hint" style="margin-top:6px">After clearing it from the app, the downloaded file can be brought back in any time via "Import / Upload Additional Data (Merge)" above, purely for verification/learning.</p></div>`;
  html += `<div class="card"><h3>Reset Application</h3><p class="hint">Permanently erases all data on this device and starts fresh.</p>
    <button class="btn danger" onclick="resetApp()">Erase All Data</button></div>`;
  return html;
}
// Merges records from an uploaded JSON file into the current DB, keyed by their own id —
// unlike Restore (which replaces everything), this only ADDS records whose id isn't already
// present, so it's safe to use for bringing in extra test entries without disturbing real data.
function importMergeJSON(){
  const inp = document.getElementById('importFile');
  if(!inp.files.length){ alert('Choose a JSON file first.'); return; }
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = JSON.parse(e.target.result);
      const counts = {members:0, loans:0, transactions:0, meetings:0, cif:0, revolvingFund:0, bankLoans:0, skipped:0};
      let maxSeq = DB.seq||1;
      const bumpSeq = id => { const m = String(id).match(/(\d+)$/); if(m) maxSeq = Math.max(maxSeq, parseInt(m[1],10)+1); };

      (data.members||[]).forEach(m=>{
        if(DB.members.some(x=>x.id===m.id)){ counts.skipped++; return; }
        DB.members.push(m); counts.members++; bumpSeq(m.id);
      });
      (data.loans||[]).forEach(l=>{
        if(DB.loans.some(x=>x.id===l.id)){ counts.skipped++; return; }
        DB.loans.push(l); counts.loans++; bumpSeq(l.id);
      });
      (data.meetings||[]).forEach(mt=>{
        if(DB.meetings.some(x=>x.id===mt.id)){ counts.skipped++; return; }
        DB.meetings.push(mt); counts.meetings++; bumpSeq(mt.id);
      });
      (data.cif||[]).forEach(c=>{ DB.cif.push(c); counts.cif++; });
      // Revolving Fund entries carry no id of their own (same as when entered through Record RF
      // Received), so — like CIF above — they are simply appended, never de-duplicated by id.
      (data.revolvingFund||[]).forEach(r=>{ DB.revolvingFund.push(r); counts.revolvingFund++; });
      // Bank Loan (TL/CC) facilities DO carry their own id (BKLN-...), so they are de-duplicated
      // the same way Members/Loans/Meetings/Transactions are.
      (data.bankLoans||[]).forEach(b=>{
        if(DB.bankLoans.some(x=>x.id===b.id)){ counts.skipped++; return; }
        DB.bankLoans.push(b); counts.bankLoans++; bumpSeq(b.id);
      });
      (data.transactions||[]).forEach(t=>{
        if(DB.transactions.some(x=>x.id===t.id)){ counts.skipped++; return; }
        DB.transactions.push(t); counts.transactions++; bumpSeq(t.id);
      });
      if(data.expenseCategories) data.expenseCategories.forEach(c=>{ if(!DB.expenseCategories.includes(c)) DB.expenseCategories.push(c); });
      if(data.grading && data.grading.history) Object.keys(data.grading.history).forEach(ym=>{ if(!DB.grading.history[ym]) DB.grading.history[ym] = data.grading.history[ym]; });
      DB.seq = maxSeq;
      // If this merge actually brought in Complete-Sample-Data or Demo-Data tagged records (e.g.
      // bringing a "Download Sample Data (.json)" file back in after Clear Sample Data), the
      // Backup & Restore screen's own "currently loaded" card should say so too — otherwise it
      // keeps showing "Load Complete Sample Data" even though sample records are now sitting right
      // there in every menu, which would be confusing. This never OVERWRITES an already-true flag.
      if(DB.members.some(m=>m.sample) || DB.loans.some(l=>l.sample) || DB.transactions.some(t=>t.sample)) DB.settings.sampleDataLoaded = true;
      if(DB.members.some(m=>m.demo) || DB.loans.some(l=>l.demo) || DB.transactions.some(t=>t.demo)) DB.settings.demoDataLoaded = true;

      const tb = generateTrialBalance();
      logAudit('IMPORT_MERGE', counts.members+' member(s), '+counts.loans+' loan(s), '+counts.meetings+' meeting(s), '+counts.bankLoans+' bank facility(ies), '+counts.transactions+' transaction(s) imported; '+counts.skipped+' duplicate(s) skipped');
      let msg = 'Imported '+counts.members+' member(s), '+counts.loans+' loan(s), '+counts.meetings+' meeting(s), '+counts.cif+' CIF tranche(s), '+counts.revolvingFund+' Revolving Fund entr(y/ies), '+counts.bankLoans+' bank facility(ies), '+counts.transactions+' transaction(s)'+(counts.skipped?(' — '+counts.skipped+' duplicate id(s) skipped'):'')+'.';
      if(tb.diff!==0) msg += ' Note: Trial Balance now shows a difference of '+rupee(Math.abs(tb.diff))+' — check Data Quality if you imported transactions without their related records.';
      flash(tb.diff!==0?'error':'ok', msg);
      render();
    }catch(err){ alert('Import failed: '+err.message); }
  };
  reader.readAsText(inp.files[0]);
}
function exportBackup(){
  if(PRACTICE.on){ alert('Practice mode: backup is disabled so sample data never mixes with your real books.'); return; }
  downloadFile('shg_backup_'+todayStr()+'.json', JSON.stringify(DB,null,2), 'application/json');
  DB.settings.lastBackupAt = nowStamp();
  logAudit('BACKUP_EXPORT','Full backup downloaded');
}
function restoreBackup(){
  if(PRACTICE.on){ alert('Practice mode: leave practice first.'); return; }
  const inp = document.getElementById('restoreFile');
  if(!inp.files.length){ alert('Choose a backup .json file first.'); return; }
  if(!confirm('This will replace ALL current data. Continue?')) return;
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = JSON.parse(e.target.result);
      if(!data.members || !data.transactions) throw new Error('This does not look like a valid backup file.');
      // A full backup (from "Export Backup" below) always carries its own `profile` and `settings`
      // — a partial file such as the one "Download Sample Data (.json)" or "Complete Sample Data"
      // produces never does, since those are deliberately just the record arrays, meant for
      // "Import / Upload Additional Data (Merge)" above, not a full restore. Catching that here,
      // with a specific, actionable message, is far better than letting DB get overwritten with a
      // half-shaped object and crashing moments later on some unrelated missing field.
      if(!data.profile || !data.settings){
        throw new Error('This file looks like a partial export (e.g. from "Complete Sample Data" or a Merge file), not a full backup — it is missing the SHG Profile/Settings a full backup always has. Use "Import / Upload Additional Data (Merge)" above for this file instead. "Restore from Backup" only works with a file downloaded from "Export Backup" below.');
      }
      DB = data;
      // Bring an older full backup's shape up to date (it may predate a field introduced since it
      // was taken — e.g. DB.auditLog, DB.revolvingFund, DB.bankLoans) instead of crashing on the
      // first missing one. See migrateDB() — the same function normal start-up uses.
      migrateDB();
      logAudit('BACKUP_RESTORE','Data restored from backup file');
      flash('ok','Backup restored.'); render();
    }catch(err){ alert('Restore failed: '+err.message); }
  };
  reader.readAsText(inp.files[0]);
}
function resetApp(){
  if(!confirm('This will permanently erase ALL data on this device. This cannot be undone. Continue?')) return;
  if(!confirm('Are you absolutely sure? Consider exporting a backup first.')) return;
  DB = freshDB(); saveDB(); flash('ok','Application data has been reset.'); ROUTE='dashboard'; render();
}

/* ============================================================ SETTINGS */
function viewSettings(){
  let html = `<div class="section-title"><h2>Settings</h2></div>`;
  html += `<div class="card"><h3>Current User</h3><form onsubmit="return saveUserSettings(event)">
    <div class="row">
      <div class="field"><label>Name</label><input name="currentUserName" value="${esc(DB.settings.currentUserName)}"></div>
      <div class="field"><label>Role</label><select name="currentUserRole">${ROLES.map(r=>`<option ${DB.settings.currentUserRole===r?'selected':''}>${r}</option>`).join('')}</select></div>
    </div>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>Opening Balances</h3><p class="hint">Posted as a proper journal entry (Debit Cash/Bank, Credit SHG Fund) so the Trial Balance stays correct. Saving again replaces the earlier opening entry via a reversal, never a silent overwrite.</p><form onsubmit="return saveOpening(event)">
    <div class="row">
      <div class="field"><label>Opening Cash ₹</label><input type="number" step="0.01" name="openingCash" value="${DB.settings.openingCash||0}"></div>
      <div class="field"><label>Opening Bank ₹</label><input type="number" step="0.01" name="openingBank" value="${DB.settings.openingBank||0}"></div>
      <div class="field"><label>As on Date</label><input type="date" name="openingDate" value="${esc(DB.settings.openingDate||todayStr())}"></div>
    </div>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>Expense Categories</h3>
    ${DB.expenseCategories.map((c,i)=>`<span class="badge grey" style="margin:2px">${esc(c)} <a style="cursor:pointer;color:var(--red)" onclick="removeExpCat(${i})">×</a></span>`).join(' ')}
    <form onsubmit="return addExpCat(event)" style="margin-top:10px"><div class="row"><div class="field" style="flex:2"><input name="cat" placeholder="New category name" required></div><button class="btn secondary" type="submit">Add</button></div></form>
  </div>`;

  html += `<div class="card"><h3>Monthly / Annual Closing</h3>
    <p class="hint">For the full validation checklist (Trial Balance, cash/bank, loans, CIF, savings, data quality) use <a style="cursor:pointer" onclick="go('closing')">Month-End Closing</a>. This quick control does the same thing without the checklist view.</p>
    <div class="row"><div class="field"><label>Close Month</label><input type="month" id="closeMonth" value="${monthKey(todayStr())}"></div>
    <button class="btn secondary" style="align-self:flex-end;height:38px" onclick="closePeriod()">Close Period</button></div>
    <p class="hint">Closed periods: ${DB.closedPeriods.length?DB.closedPeriods.join(', '):'none'}</p>
    ${DB.closedPeriods.length?`<div class="row"><div class="field"><label>Reopen Month</label><select id="reopenMonth">${DB.closedPeriods.map(p=>`<option>${p}</option>`).join('')}</select></div><button class="btn secondary danger" style="align-self:flex-end;height:38px" onclick="reopenPeriod()">Reopen</button></div>`:''}
  </div>`;

  html += `<div class="card"><h3>Grading Framework Version</h3><form onsubmit="return saveGradingVersion(event)">
    <div class="field"><label>Version Label</label><input name="ruleVersion" value="${esc(DB.grading.ruleVersion)}"></div>
    <p class="hint">Changing this label does not alter previously saved monthly grades — each saved grade permanently records the version used at the time.</p>
    <button class="btn" type="submit">Save</button>
  </form></div>`;

  html += `<div class="card"><h3>AI SHG Manager — AI Mode</h3>
    <p class="hint">AI Status: <b>${esc(aiStatusLabel())}</b>. In <b>Local / Offline</b> mode (the default), the AI SHG Manager answers entirely from this app's own stored data and calculation functions on this device — no data leaves it, no internet is required, and nothing ever breaks if no API is configured. <b>External AI</b> is strictly optional and, if you turn it on, is used only to phrase richer natural-language explanations — it is never used for accounting, validation, grading, loan calculations or LokOS preparation, all of which always come from this app's own engine. If External AI is selected but unreachable, misconfigured or fails for any reason, the app automatically falls back to Local AI and says so.</p>
    <form onsubmit="return saveAISettings(event)">
      <div class="field"><label>AI Mode</label><select name="aiMode" onchange="document.getElementById('aiExternalFields').style.display=this.value==='external'?'':'none'">
        <option value="local" ${DB.settings.aiMode!=='external'?'selected':''}>Local / Offline — Default</option>
        <option value="external" ${DB.settings.aiMode==='external'?'selected':''}>External AI — Optional</option>
      </select></div>
      <div id="aiExternalFields" style="display:${DB.settings.aiMode==='external'?'':'none'}">
        <div class="row">
          <div class="field"><label>Provider Name (label only)</label><input name="aiApiProvider" value="${esc(DB.settings.aiApiProvider||'')}" placeholder="e.g. OpenAI / Azure / your own service"></div>
          <div class="field"><label>API Endpoint URL</label><input name="aiApiEndpoint" value="${esc(DB.settings.aiApiEndpoint||'')}" placeholder="https://your-ai-provider.example/endpoint"></div>
        </div>
        <div class="field"><label>API Key</label><input type="password" name="aiApiKey" value="${esc(DB.settings.aiApiKey||'')}" placeholder="Stored only in this browser's local storage — never hard-coded in this file" autocomplete="off"></div>
        <p class="hint">Only minimum, non-identifying figures (balances, counts, totals) are ever sent to this endpoint — never Aadhaar numbers, mobile numbers, bank account numbers, addresses or member names. You will be asked to confirm this once per session before the first External AI request.</p>
      </div>
      <button class="btn" type="submit">Save</button>
      ${(DB.settings.aiApiKey||DB.settings.aiMode==='external')?'<button type="button" class="btn secondary" onclick="clearAIKey()">Reset to Local Mode</button>':''}
    </form>
  </div>`;
  return html;
}
function aiExternalConfigured(){ return DB.settings.aiMode==='external' && !!(DB.settings.aiApiEndpoint||'').trim() && !!(DB.settings.aiApiKey||'').trim(); }
function aiStatusLabel(){
  if(DB.settings.aiMode!=='external') return aiT('Local (offline, rule-based — no data leaves this device)','लोकल (ऑफ़लाइन, नियम-आधारित — कोई डेटा इस डिवाइस से बाहर नहीं जाता)');
  if(aiExternalConfigured()) return aiT('External AI configured (','बाहरी एआई कॉन्फ़िगर किया गया (')+esc(DB.settings.aiApiProvider||DB.settings.aiApiEndpoint)+') — '+aiT('falls back to Local automatically if unreachable','अनुपलब्ध होने पर स्वतः लोकल पर वापस आ जाता है');
  return aiT('External AI selected but not fully configured (endpoint/key missing) — using Local for now','बाहरी एआई चयनित है पर पूरी तरह कॉन्फ़िगर नहीं (एंडपॉइंट/कुंजी अनुपलब्ध) — फिलहाल लोकल का उपयोग');
}
function saveAISettings(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  DB.settings.aiMode = (f.get('aiMode')==='external') ? 'external' : 'local';
  DB.settings.aiApiProvider=(f.get('aiApiProvider')||'').trim();
  DB.settings.aiApiEndpoint=(f.get('aiApiEndpoint')||'').trim();
  DB.settings.aiApiKey=(f.get('aiApiKey')||'').trim();
  if(DB.settings.aiMode==='local') AI_EXTERNAL_CONSENTED = false; // re-ask if External is turned on again later
  flash('ok','AI settings saved.'); render(); return false;
}
function clearAIKey(){ DB.settings.aiMode='local'; DB.settings.aiApiProvider=''; DB.settings.aiApiEndpoint=''; DB.settings.aiApiKey=''; AI_EXTERNAL_CONSENTED=false; flash('ok','AI SHG Manager reset to Local mode.'); render(); }
function saveUserSettings(ev){ ev.preventDefault(); const f=new FormData(ev.target); Object.assign(DB.settings, Object.fromEntries(f.entries())); flash('ok','Saved.'); render(); return false; }
function saveOpening(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    postOpeningBalances(f.get('openingCash'), f.get('openingBank'), f.get('openingDate'));
    flash('ok','Opening balances posted.');
  }catch(e){ flash('error', e.message); }
  render(); return false;
}
function addExpCat(ev){ ev.preventDefault(); const f=new FormData(ev.target); const c=f.get('cat').trim(); if(c && !DB.expenseCategories.includes(c)) DB.expenseCategories.push(c); render(); return false; }
function removeExpCat(i){ DB.expenseCategories.splice(i,1); render(); }
function closePeriod(){
  const v = document.getElementById('closeMonth').value; if(!v) return;
  const result = closeMonth(v, false);
  if(!result.ok){
    if(confirm('This month has unresolved critical checks. For the full checklist, use Month-End Closing. Close anyway with an authorised override?')){
      closeMonth(v, true);
      flash('ok', v+' closed with an authorised override — see Month-End Closing for details.');
    } else { flash('error', 'Not closed. Open Month-End Closing to see what needs attention.'); }
  } else {
    flash('ok', v+' closed. Grade: '+(result.grade.gradePending?'Pending':result.grade.grade)+'.');
  }
  render();
}
function reopenPeriod(){ const v = document.getElementById('reopenMonth').value; reopenPeriodFrom('settings', v); }
function saveGradingVersion(ev){ ev.preventDefault(); const f=new FormData(ev.target); DB.grading.ruleVersion=f.get('ruleVersion'); flash('ok','Grading version updated.'); render(); return false; }

/* ============================================================ HELP */
// A running list of newer features, kept here as its own function so it is easy to keep adding
// to as the app grows, and so Help & Training stays in sync with whatever has actually been built —
// every entry below describes a real, working feature in this copy of the app, never a planned one.
function viewHelpFeatures(){
  let html = `<div class="section-title" style="margin-top:18px"><h2>Features at a Glance</h2></div>`;
  const featureItems = [
    ['Panchsutra — The Five Pillars of a Good SHG','The Dashboard always shows a rolling AVERAGE of the last 6 months for the five DAY-NRLM pillars (Regular Meetings, Regular Savings, Regular Inter-loaning, Timely Repayment, Updated Books of Accounts) — so it never flashes a false 0% on day 1 of a new month. To check one specific month instead, open SHG Grading and use the "Panchsutra — Specific Month" picker.'],
    ['Standard SHG Books / Registers (15 Registers)','Registers (Printable) in the left menu auto-prepares all 15 standard DAY-NRLM registers — Members Register, Minutes Book, Savings Register, Internal Loan Register, Loan Repayment Register, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset Register, Receipts & Payments Account, Income & Expenditure Account, Trial Balance, Balance Sheet and Loan/CIF Register — plus the earlier Meeting, Attendance, Interest and Pass Book registers. Every register has View (print preview), Share (WhatsApp/Email-ready text) and Print buttons.'],
    ['Official NABARD SHG Grading (Format 1 & 2)','SHG Grading also reproduces the official NABARD Fresh-Linkage (Format 1) and Repeat-Linkage (Format 2) grading proformas exactly — indicators, allotted marks, formulas and A/B/C/D grade bands — with its own Period From/To picker. Every figure shows "Basis"/"How this was calculated" so nothing is a black box, and CC Ops (interest servicing, overdrawing) auto-computes from your own Cash Credit ledger wherever possible.'],
    ['Difference Guard — No Entry Is Saved If It Creates a Difference','After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.'],
    ['Video Tutorials, Field Hints and Punjabi / Hindi / English','Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.'],
    ['Easy Mode, Read Aloud and Text Size','Easy Mode (Dashboard → Switch to Easy Mode) replaces the long menu with 8 big picture buttons — Hold a meeting, Members, Savings, Loans, Print statements, Learn by video, Save backup, Ask for help — in simple words, with bigger text and a plain-language summary of cash, bank, savings and loans. Press the orange 🔊 button on any screen to hear it read aloud (Hindi/Punjabi need that voice installed on the phone). Use A / A+ / A++ to change text size. Choose Show all menus at any time to return to the full app; nothing is removed.'],
    ['Daily Entries Upload — Savings, Repayments, Loans, Expenses from One Excel Sheet','Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.'],
    ['Smart Tools — Loan Health, WhatsApp Passbook, Speak the Meeting, Bank Package, Photo Proof, Compare Groups, Year in Review, Practice Mode','Smart Tools (left menu) add: Loan Health traffic lights, a WhatsApp passbook picture for every member, voice or typed meeting entry that is checked before posting, a one-page Bank-Ready Package, photo proof and a logo for statements, side-by-side comparison of many groups\' backups, a Year in Review, reminders on the Dashboard, and a Practice Mode that saves nothing. All of them read the same books — nothing is entered twice.'],
    ['Automatic Data Quality Checks','After every entry anywhere in the app, Data Quality Check runs automatically. Any critical (red) issue — a negative balance, a Trial Balance mismatch, a mismatched loan schedule — shows as a banner on every screen with a concrete suggested fix, until it is resolved.'],
    ['Cash Can Never Go Negative','The accounting engine itself refuses to post any entry that would take Cash in Hand below zero (except a reversal), so an accidental double-payment or an out-of-order entry is caught immediately, before it ever reaches the ledger.'],
    ['Reducing-Balance Interest Only (New Loans/CIF)','New Loan and new CIF forms now offer only the Reducing-Balance interest method, matching standard SHG/bank practice. Older "Flat"-tagged loans from a restored backup still calculate correctly for backward compatibility.'],
    ['Duplicate-Entry Warnings','The Meeting screen and the Journal Voucher screen both warn (Post Anyway / Cancel) if an entry looks like it may already have been posted — same member, same amount, same/very-close date — catching an accidental double-entry before it is saved, without ever blocking a genuine repeat transaction.'],
    ['Bank Loan / Cash Credit Due-Date Reminders','Once a Term Loan or Cash Credit facility\'s next instalment/interest falls due, a red reminder banner — naming the facility, account number and days overdue — appears on every screen in the app, not just the Dashboard, until a Drawal/Repayment is actually posted against it.'],
    ['Monthly Statements — Monthly Member Statements (Printable Record, Print All, WhatsApp/Email)','Monthly Member Statements (Records → Statements) is a printable monthly SHG record. Pick a Financial Year and Month (default: the previous completed month) and the app builds, strictly as at that month-end, each member\'s Savings statement, a separate section for every loan (principal and interest kept apart, with instalments due, arrears and next due date), the month\'s transactions, and the member\'s position at month-end. A Consolidated Monthly Statement for the whole SHG adds savings and loan summaries, CIF / Revolving Fund / Bank Term Loan / Cash Credit shown separately, Receipts & Payments, accounting control checks and a signature block for President, Secretary and Treasurer. Print All Members prints the cover, the consolidated statement, every member on a new A4 page, and a control summary — after first running validation (you may view errors or print anyway). WhatsApp/Email carry only a short summary. Statement History records Generated, Printed, Shared and Sent separately; only Mark as Sent marks sent. Nothing is entered twice and no figure is calculated separately from the books, so a closed month can be reproduced later even after new transactions are entered.'],
    ['Complete Sample Data','Backup & Restore offers a deterministic, fully-filled 15-member "Complete Sample Data" set (separate from the randomised "Demo Data") for training and demonstration. Download it as a JSON file and bring it into another copy of this app anytime via Import / Upload Additional Data (Merge).'],
    ['Average Group Corpus = (Opening + Closing) ÷ 2','Wherever Average Group Corpus feeds a calculation — NABARD Grading\'s Velocity of Lending and the Panchsutra Inter-loaning score — it is the true (Opening Corpus + Closing Corpus) ÷ 2 for the exact period selected, reconstructed from the ledger as it actually stood on those dates, not an approximation from today\'s live corpus.'],
    ['Ask AI — Find Every Difference/Mismatch','Ask AI can be asked in plain language to find every difference or mismatch across the SHG\'s data in one go (Trial Balance, meeting cash-counted-vs-entered differences, critical Data Quality issues) — see Ask AI in the AI SHG Manager.']
  ];
  html += featureItems.map(([t,d])=>`<div class="card"><h3>${esc(t)}</h3><p style="margin:0;color:var(--muted);font-size:13.5px">${esc(d)}</p></div>`).join('');
  return html;
}
function viewHelp(){
  let html = `<div class="section-title"><h2>Help & Training</h2></div>`;
  const items = [
    ['Cash Book / Bank Book','Chronological record of every cash/bank receipt and payment, with a running balance. Every transaction posted anywhere in the app (Meetings, Savings, Loans, CIF, Expenses) appears here automatically.'],
    ['General Ledger','Shows all debit/credit movements and the running balance for one account at a time — e.g. Member Savings, Interest Income.'],
    ['Trial Balance','Lists every account with its closing debit or credit balance. Total debits must equal total credits; if not, the app flags it under Data Quality.'],
    ['Example — Savings Collected in Cash','Debit: Cash in Hand. Credit: Member Savings. Cash increases; the SHG owes more to the member.'],
    ['Example — Loan Disbursed','Debit: Member Loans Outstanding. Credit: Cash/Bank. An asset (amount owed by the member) is created; cash or bank reduces.'],
    ['Example — Loan Repayment (Principal + Interest)','Debit: Cash/Bank for the full amount received. Credit: Member Loans Outstanding for the principal portion. Credit: Interest Income for the interest portion.'],
    ['Example — Cash Deposited into Bank','Debit: Bank. Credit: Cash. Record this as a Journal Voucher under Transactions.'],
    ['Example — CIF Received','Debit: Bank. Credit: CIF (liability — repayable to VO/CLF/NRLM).'],
    ['Example — Meeting Expense','Debit: the relevant Expense account. Credit: Cash/Bank.'],
    ['Bringing in an Existing SHG (Bulk Data Import)', migrationHelpTextEN()],
    ['Common Mistakes','Entering the same collection twice from both the Meeting screen and a separate Savings entry; forgetting to select the correct loan when recording a repayment; posting into a closed period without reopening it first.']
  ];
  html += items.map(([t,d])=>`<div class="card"><h3>${esc(t)}</h3><p style="margin:0;color:var(--muted);font-size:13.5px">${esc(d)}</p></div>`).join('');
  html += viewHelpFeatures();
  html += `<div class="card"><h3>About This Application</h3><p style="color:var(--muted);font-size:13.5px">This is a self-contained, offline-first SHG records, accounting and grading tool. It runs entirely in the browser and stores data only on this device (browser local storage) — nothing is sent anywhere. Use Backup & Restore regularly, and after any browser data clearing, restore from your last backup. It does not connect to any official LokOS/DAY-NRLM system; it prepares validated, correctly formatted data for submission through whatever mechanism your SRLM/DAY-NRLM officially authorises.</p><p style="color:var(--muted);font-size:13.5px;margin-top:8px"><b>Developed by Anil Sharma</b>, Former General Manager, Central Bank of India.</p></div>`;
  return html;
}

/* ============================================================ AI SHG MANAGER
   An advisory-only layer. It NEVER posts, edits, deletes or auto-approves any accounting
   record, loan term, grade or LokOS export — it only reads the app's own existing central
   functions (accountBalance, memberDueInfos, runDataQuality, generateTrialBalance,
   computeGrading, monthClosingChecklist, calculateCorpus, incomeExpenditure) and explains
   what they already say. Any action a user takes on an AI suggestion still goes through the
   app's normal screens and validation — AI Suggestion → User Review → User Confirmation →
   Existing Validation Engine → Post/Save. Runs fully offline/local by default; an optional
   API key (Settings) is for a future external AI connection only and is never required.
   Bilingual: every AI-generated sentence is built through aiT(english, hindi) and follows the
   app's existing EN/हिं toggle (DB.settings.language) — the same one used for the rest of the UI. */
function aiT(en, hi, pa){ const l=DB.settings.language; return l==='hi' ? hi : ((l==='pa' && pa) ? pa : en); }
function aiOverdueLoanRows(asOfDate){
  asOfDate = asOfDate || todayStr();
  const rows = [];
  DB.loans.filter(l=>l.status!=='Closed').forEach(loan=>{
    const infos = memberDueInfos(loan.memberId, asOfDate);
    const info = infos.find(i=>i.loan.id===loan.id);
    if(info && info.totalDue>0.5){
      const mem = DB.members.find(m=>m.id===loan.memberId);
      rows.push(Object.assign({loan, member:mem, memberName: mem?mem.name:aiT('(unknown member)','(अज्ञात सदस्य)')}, info));
    }
  });
  return rows.sort((a,b)=>b.totalDue-a.totalDue);
}
function aiContext(){
  const ym = monthKey(todayStr());
  const dq = runDataQuality();
  const tb = generateTrialBalance();
  const grading = computeGrading(ym);
  const corpus = calculateCorpus();
  const ie = incomeExpenditure(fyStart(), todayStr());
  const overdue = aiOverdueLoanRows();
  const active = activeMembers();
  return {
    asOf: todayStr(), ym,
    shgName: DB.profile.name || aiT('This SHG','यह एसएचजी'),
    cash: accountBalance('CASH'), bank: accountBalance('BANK'), upi: accountBalance('UPI'),
    activeMemberCount: active.length, totalMemberCount: DB.members.length,
    totalSavings: active.reduce((s,m)=>s+memberSavingsBalance(m.id),0),
    activeLoans: DB.loans.filter(l=>l.status!=='Closed'),
    totalLoanOutstanding: DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0),
    overdue, overdueTotal: Math.round(overdue.reduce((s,r)=>s+r.totalDue,0)*100)/100,
    cifOutstanding: cifOutstanding(),
    dq, dqRed: dq.filter(i=>i.sev==='red').length, dqAmber: dq.filter(i=>i.sev==='amber').length,
    tb, grading, corpus, ie
  };
}
function aiHealthCards(){
  const c = aiContext();
  const dataHealth = c.dqRed>0?'red':(c.dqAmber>0?'amber':'green');
  const accountingHealth = c.tb.diff===0 ? 'green' : 'red';
  const loanHealth = c.overdue.length===0 ? 'green' : (c.overdue.length<=3?'amber':'red');
  const checklist = monthClosingChecklist(c.ym);
  const criticalFails = checklist.filter(x=>!x.ok && !x.warnOnly).length;
  const monthEndStatus = criticalFails>0 ? aiT('Not Ready','तैयार नहीं') : (checklist.some(x=>!x.ok)?aiT('Attention Required','ध्यान आवश्यक'):aiT('Ready','तैयार'));
  const gradingStatus = c.grading.gradePending ? aiT('Pending — data correction required','लंबित — डेटा सुधार आवश्यक') : ((c.grading.grade||'—')+' ('+c.grading.overall.toFixed(0)+'%)');
  const lokosReadiness = c.dqRed>0 ? aiT('Upload Not Permitted','अपलोड की अनुमति नहीं') : (c.dqAmber>0?aiT('Correction Recommended','सुधार की सलाह'):aiT('Ready for Upload','अपलोड के लिए तैयार'));
  const alerts = [];
  if(c.cash<0) alerts.push(aiT('Cash balance is negative — review recent cash entries.','नकद शेष ऋणात्मक है — हाल की नकद प्रविष्टियाँ जाँचें।'));
  if(c.bank<0) alerts.push(aiT('Bank balance is negative — review recent bank entries.','बैंक शेष ऋणात्मक है — हाल की बैंक प्रविष्टियाँ जाँचें।'));
  if(c.tb.diff!==0) alerts.push(aiT('Trial Balance does not match (difference '+rupee(Math.abs(c.tb.diff))+'). This should not normally occur — check Data Quality.','तलपट (Trial Balance) मेल नहीं खा रहा (अंतर '+rupee(Math.abs(c.tb.diff))+')। यह सामान्यतः नहीं होना चाहिए — डेटा गुणवत्ता जाँचें।'));
  if(c.overdue.length>0) alerts.push(aiT(c.overdue.length+' loan(s) have overdue dues totalling '+rupee(c.overdueTotal)+'. See Loan Recovery Assistant.', c.overdue.length+' ऋण(ों) पर कुल '+rupee(c.overdueTotal)+' बकाया है। ऋण वसूली सहायक देखें।'));
  if(c.dqRed>0) alerts.push(aiT(c.dqRed+' critical data-quality issue(s) need attention before this SHG can be graded or its data exported.', c.dqRed+' गंभीर डेटा-गुणवत्ता समस्याओं पर ध्यान देना आवश्यक है, तभी इस एसएचजी की ग्रेडिंग या डेटा निर्यात हो सकेगा।'));
  else if(c.dqAmber>0) alerts.push(aiT(c.dqAmber+' data-quality item(s) need attention (not critical).', c.dqAmber+' डेटा-गुणवत्ता मद(ों) पर ध्यान देना है (गंभीर नहीं)।'));
  return {c, dataHealth, accountingHealth, loanHealth, monthEndStatus, gradingStatus, lokosReadiness, alerts, checklist};
}
function aiDot(sev){ return `<span class="dot ${sev}"></span>`; }
function aiModuleBtn(route,labelEn,labelHi){ return `<button type="button" class="btn secondary small" style="margin:3px" onclick="go('${route}')">${aiT(labelEn,labelHi)}</button>`; }
function aiCard(title, bodyHtml){ return `<div class="card"><h3>${esc(title)}</h3>${bodyHtml}</div>`; }
function viewAIManager(){
  const h = aiHealthCards();
  let html = `<div class="section-title"><h2>🤖 ${aiT('AI SHG Manager','एआई एसएचजी प्रबंधक')}</h2></div>`;
  html += `<div class="msg info">${aiT('A read-only advisory layer. It reads and explains this SHG\'s own recorded data using the app\'s existing accounting, data-quality and grading engines — it never posts, edits, deletes or auto-approves any record. Every suggestion still needs your review and confirmation on the app\'s normal screens.','यह केवल-पठन सलाहकार परत है। यह ऐप के मौजूदा लेखांकन, डेटा-गुणवत्ता और ग्रेडिंग इंजनों का उपयोग करके इस एसएचजी के अपने दर्ज डेटा को पढ़ती और समझाती है — यह कभी भी किसी रिकॉर्ड को स्वयं पोस्ट, संपादित, हटाती या स्वतः स्वीकृत नहीं करती। हर सुझाव पर आपकी समीक्षा और पुष्टि ऐप की सामान्य स्क्रीनों पर ही आवश्यक है।')}</div>`;
  html += aiCard(aiT('SHG Health at a Glance','एक नज़र में एसएचजी स्वास्थ्य'), `<div class="grid cols4">
    ${stat(aiT('Data Quality','डेटा गुणवत्ता'), aiDot(h.dataHealth)+' '+(h.dataHealth==='green'?aiT('Ready','तैयार'):h.dataHealth==='amber'?aiT('Attention Required','ध्यान आवश्यक'):aiT('Error','त्रुटि')))}
    ${stat(aiT('Accounting','लेखांकन'), aiDot(h.accountingHealth)+' '+(h.accountingHealth==='green'?aiT('Balanced','संतुलित'):aiT('Mismatch','बेमेल')))}
    ${stat(aiT('Loans','ऋण'), aiDot(h.loanHealth)+' '+h.c.overdue.length+' '+aiT('overdue','बकाया'))}
    ${stat(aiT('Month-End Status','माह-अंत स्थिति'), h.monthEndStatus)}
    ${stat(aiT('Grading (this month)','ग्रेडिंग (इस माह)'), h.gradingStatus)}
    ${stat(aiT('LokOS Readiness','लोकओएस तैयारी'), h.lokosReadiness)}
  </div>`);
  html += h.alerts.length
    ? aiCard(aiT('AI Alerts','एआई अलर्ट'), h.alerts.map(a=>`<div class="msg amber" style="margin-bottom:6px">${esc(a)}</div>`).join(''))
    : `<div class="msg ok">${aiT('No AI alerts right now — everything checked looks normal.','अभी कोई एआई अलर्ट नहीं — जाँची गई हर चीज़ सामान्य दिख रही है।')}</div>`;
  html += aiCard(aiT('AI Modules','एआई मॉड्यूल'), `<div class="row" style="flex-wrap:wrap">
    ${aiModuleBtn('aiask','💬 Ask AI','💬 एआई से पूछें')}${aiModuleBtn('aidaily','📅 Daily Review','📅 दैनिक समीक्षा')}${aiModuleBtn('aidq','🔍 Data Quality Auditor','🔍 डेटा गुणवत्ता ऑडिटर')}
    ${aiModuleBtn('airecovery','💰 Loan Recovery Assistant','💰 ऋण वसूली सहायक')}${aiModuleBtn('aimonthend','🔒 Month-End Accountant','🔒 माह-अंत लेखाकार')}${aiModuleBtn('aigrading','★ Grading Assistant','★ ग्रेडिंग सहायक')}
    ${aiModuleBtn('aibusiness','📈 SHG Business Adviser','📈 एसएचजी व्यवसाय सलाहकार')}${aiModuleBtn('aireports','📝 Report Writer','📝 रिपोर्ट लेखक')}${aiModuleBtn('aitraining','🎓 Training Assistant','🎓 प्रशिक्षण सहायक')}
  </div>`);
  return html;
}

/* ---------------- Ask AI (natural-language interface over the app's own data) ---------------- */
function aiRenderResponse(r){
  let html = `<div style="margin-bottom:16px">`;
  if(r.note) html += `<div class="msg amber" style="margin-bottom:8px;font-size:13px">${esc(r.note)}</div>`;
  html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('ANSWER','उत्तर')}</div><div style="font-size:14px;margin-bottom:8px">${esc(r.answer)}${r.source==='external'?' '+badge(aiT('External AI','बाहरी एआई'),'grey'):''}</div>`;
  if(r.figures && r.figures.length) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('FIGURES','आँकड़े')}</div><ul style="margin:4px 0 8px 18px;font-size:13.5px">${r.figures.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`;
  if(r.evidence && r.evidence.length) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('EVIDENCE','प्रमाण')}</div><ul style="margin:4px 0 8px 18px;font-size:13.5px;color:var(--muted)">${r.evidence.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`;
  if(r.observation) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('OBSERVATION','अवलोकन')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(r.observation)}</div>`;
  if(r.action) html += `<div style="font-weight:700;color:var(--navy-2);font-size:12px;letter-spacing:.03em">${aiT('RECOMMENDED ACTION','अनुशंसित कार्रवाई')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(r.action)}</div>`;
  html += `<div style="font-size:11.5px;color:var(--muted)">${aiT('Data status','डेटा स्थिति')}: ${esc(r.confidence||aiT('Calculation-based, from this app\'s own stored records','गणना-आधारित, इस ऐप के अपने संग्रहीत रिकॉर्ड से'))} · ${aiT('as on','दिनांक')} ${fmtDate(todayStr())}</div>`;
  html += `</div>`;
  return html;
}
function aiAsk(qRaw){
  const q = (qRaw||'').toLowerCase().trim();
  const c = aiContext();
  const base = {confidence:aiT('Data verified — calculated from this app\'s own stored records','डेटा सत्यापित — इस ऐप के अपने संग्रहीत रिकॉर्ड से गणना की गई')};
  if(!q) return Object.assign({answer:aiT('Please type a question.','कृपया एक प्रश्न लिखें।')}, base, {confidence:'—'});
  const has = (...words)=>words.some(w=>q.includes(w));
  if(has('not saved','entry rejected','entry was rejected','fix button','difference guard','integrity','प्रविष्टि सेव नहीं','ठीक करें बटन','ਐਂਟਰੀ ਸੇਵ ਨਹੀਂ')) return Object.assign({}, base, {
    answer: aiT('After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.','हर प्रविष्टि के बाद ऐप जाँचता है कि बहियाँ मेल खाती हैं: ट्रायल बैलेंस, सभी सदस्यों की बचत / ऋण / सीआईएफ का कुल अलग-अलग खातों के जोड़ से, और हर प्रविष्टि अपने सदस्य, ऋण या सीआईएफ से जुड़ी है। यदि कोई नई प्रविष्टि अंतर पैदा करे तो वह सेव नहीं होती — बहियों में कुछ नहीं बदलता — और पॉप-अप सरल शब्दों में कारण बताता है। यदि अंतर पहले से डेटा में है (जैसे रीस्टोर या इम्पोर्ट के बाद) तो पॉप-अप कारण के साथ \'ठीक करें\' बटन दिखाता है, जैसे \'Fix: reverse entry V-00787\'। यह सुधार ऑडिट में दर्ज रिवर्सल है, डिलीट नहीं, और तुरंत बहियाँ दोबारा जाँची जाती हैं। बैंक विवरण का शेष बहियों से न मिले तो बटन बैंक मिलान खोलता है। कारण सहित अधिकृत अतिरिक्त वापसी अब भी मान्य है और केवल चेतावनी दिखती है।','ਹਰ ਐਂਟਰੀ ਮਗਰੋਂ ਐਪ ਜਾਂਚਦੀ ਹੈ ਕਿ ਬਹੀਆਂ ਮੇਲ ਖਾਂਦੀਆਂ ਹਨ: ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ, ਸਾਰੇ ਮੈਂਬਰਾਂ ਦੀ ਬੱਚਤ / ਕਰਜ਼ਾ / ਸੀ.ਆਈ.ਐਫ਼. ਦਾ ਕੁੱਲ ਵੱਖਰੇ ਖਾਤਿਆਂ ਦੇ ਜੋੜ ਨਾਲ, ਅਤੇ ਹਰ ਐਂਟਰੀ ਆਪਣੇ ਮੈਂਬਰ, ਕਰਜ਼ੇ ਜਾਂ ਸੀ.ਆਈ.ਐਫ਼. ਨਾਲ ਜੁੜੀ ਹੈ। ਜੇ ਕੋਈ ਨਵੀਂ ਐਂਟਰੀ ਫ਼ਰਕ ਪਾਵੇ ਤਾਂ ਉਹ ਸੇਵ ਨਹੀਂ ਹੁੰਦੀ — ਬਹੀਆਂ ਵਿੱਚ ਕੁਝ ਨਹੀਂ ਬਦਲਦਾ — ਅਤੇ ਪੌਪ-ਅੱਪ ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ ਕਾਰਨ ਦੱਸਦਾ ਹੈ। ਜੇ ਫ਼ਰਕ ਪਹਿਲਾਂ ਤੋਂ ਡਾਟੇ ਵਿੱਚ ਹੈ (ਜਿਵੇਂ ਰੀਸਟੋਰ ਜਾਂ ਇੰਪੋਰਟ ਮਗਰੋਂ) ਤਾਂ ਪੌਪ-ਅੱਪ ਕਾਰਨ ਸਮੇਤ \'ਠੀਕ ਕਰੋ\' ਬਟਨ ਦਿਖਾਉਂਦਾ ਹੈ। ਇਹ ਸੁਧਾਰ ਆਡਿਟ ਵਿੱਚ ਦਰਜ ਰਿਵਰਸਲ ਹੈ, ਮਿਟਾਉਣਾ ਨਹੀਂ, ਅਤੇ ਤੁਰੰਤ ਬਹੀਆਂ ਦੁਬਾਰਾ ਜਾਂਚੀਆਂ ਜਾਂਦੀਆਂ ਹਨ। ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਦਾ ਬਕਾਇਆ ਬਹੀਆਂ ਨਾਲ ਨਾ ਮਿਲੇ ਤਾਂ ਬਟਨ ਬੈਂਕ ਮਿਲਾਨ ਖੋਲ੍ਹਦਾ ਹੈ। ਕਾਰਨ ਸਮੇਤ ਅਧਿਕਾਰਤ ਵਾਧੂ ਵਾਪਸੀ ਹੁਣ ਵੀ ਮਨਜ਼ੂਰ ਹੈ ਅਤੇ ਸਿਰਫ਼ ਚੇਤਾਵਨੀ ਦਿਖਦੀ ਹੈ।'),
    figures: aiT(['No figure is calculated here — this explains how the safeguard works.'],['यहाँ कोई आँकड़ा गणना नहीं हुआ — यह सुरक्षा व्यवस्था की व्याख्या है।'],['ਇੱਥੇ ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਹੋਇਆ — ਇਹ ਸੁਰੱਖਿਆ ਪ੍ਰਬੰਧ ਦੀ ਵਿਆਖਿਆ ਹੈ।']),
    evidence:[aiT('From this app\'s Difference Guard (Help & Training → Features at a Glance)','इस ऐप के अंतर-सुरक्षा (Help & Training → Features at a Glance) से','ਇਸ ਐਪ ਦੀ ਫ਼ਰਕ-ਸੁਰੱਖਿਆ ਤੋਂ')],
    action: aiT('Open Data Quality Check to see every difference with its Fix.','हर अंतर और उसका सुधार देखने के लिए डेटा गुणवत्ता जाँच खोलें।','ਹਰ ਫ਼ਰਕ ਅਤੇ ਉਸਦਾ ਸੁਧਾਰ ਵੇਖਣ ਲਈ ਡਾਟਾ ਗੁਣਵੱਤਾ ਜਾਂਚ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('video','tutorial','how to use','how to fill','what to fill','hint','suggestion','punjabi','पंजाबी','वीडियो','ਵੀਡੀਓ','ਪੰਜਾਬੀ')) return Object.assign({}, base, {
    answer: aiT('Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.','वीडियो ट्यूटोरियल (बाएँ मेनू में, या डैशबोर्ड के ऊपर के कार्ड में) में अंग्रेज़ी, हिन्दी और पंजाबी में 9+ पाठ हैं। \'वीडियो गाइड चलाएँ\' दबाएँ — भाषा के बटनों सहित एनिमेटेड, आवाज़ वाला निर्देश, बिना इंटरनेट चलता है। अपने रिकॉर्ड किए वीडियो (यूट्यूब, गूगल ड्राइव, .mp4 लिंक) हर पाठ और भाषा के लिए जोड़ सकते हैं। हर खाने के नीचे भूरा सुझाव बताता है क्या भरना है (उदाहरण सहित), और मान गलत लगे तो नारंगी चेतावनी तुरंत दिखती है (मोबाइल 10 अंक नहीं, आईएफ़एससी गलत, बहुत बड़ी राशि, ब्याज 36% से अधिक, भविष्य की तारीख)। पूरे ऐप की भाषा बदलने के लिए ऊपर EN / हिं / ਪੰ बटन दबाएँ। हिन्दी/पंजाबी आवाज़ के लिए फ़ोन में वह आवाज़ इंस्टॉल होनी चाहिए, नहीं तो लिखित चरण दिखते हैं।','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ (ਖੱਬੇ ਮੇਨੂ ਵਿੱਚ, ਜਾਂ ਡੈਸ਼ਬੋਰਡ ਦੇ ਉੱਪਰਲੇ ਕਾਰਡ ਵਿੱਚ) ਵਿੱਚ ਅੰਗਰੇਜ਼ੀ, ਹਿੰਦੀ ਅਤੇ ਪੰਜਾਬੀ ਵਿੱਚ 9+ ਪਾਠ ਹਨ। \'ਵੀਡੀਓ ਗਾਈਡ ਚਲਾਓ\' ਦਬਾਓ — ਭਾਸ਼ਾ ਬਟਨਾਂ ਸਮੇਤ ਐਨੀਮੇਟਡ, ਆਵਾਜ਼ ਵਾਲੀ ਗਾਈਡ, ਬਿਨਾਂ ਇੰਟਰਨੈੱਟ ਚੱਲਦੀ ਹੈ। ਆਪਣੇ ਰਿਕਾਰਡ ਕੀਤੇ ਵੀਡੀਓ (ਯੂਟਿਊਬ, ਗੂਗਲ ਡਰਾਈਵ, .mp4 ਲਿੰਕ) ਹਰ ਪਾਠ ਅਤੇ ਭਾਸ਼ਾ ਲਈ ਜੋੜ ਸਕਦੇ ਹੋ। ਹਰ ਖਾਨੇ ਹੇਠਾਂ ਸਲੇਟੀ ਸੁਝਾਅ ਦੱਸਦਾ ਹੈ ਕੀ ਭਰਨਾ ਹੈ (ਉਦਾਹਰਣ ਸਮੇਤ), ਅਤੇ ਮੁੱਲ ਗਲਤ ਲੱਗੇ ਤਾਂ ਸੰਤਰੀ ਚੇਤਾਵਨੀ ਤੁਰੰਤ ਦਿਖਦੀ ਹੈ। ਪੂਰੀ ਐਪ ਦੀ ਭਾਸ਼ਾ ਬਦਲਣ ਲਈ ਉੱਪਰ EN / ਹਿੰ / ਪੰ ਬਟਨ ਦਬਾਓ। ਹਿੰਦੀ/ਪੰਜਾਬੀ ਆਵਾਜ਼ ਲਈ ਫ਼ੋਨ ਵਿੱਚ ਉਹ ਆਵਾਜ਼ ਇੰਸਟਾਲ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ, ਨਹੀਂ ਤਾਂ ਲਿਖਤੀ ਕਦਮ ਦਿਖਦੇ ਹਨ।'),
    figures: aiT(['Lessons: set up profile, add members, import existing data, record a meeting, give a loan, CIF/RF, bank loan, month-end statements, backup, difference check.'],['पाठ: प्रोफ़ाइल, सदस्य, मौजूदा डेटा, बैठक, ऋण, सीआईएफ/आरएफ, बैंक ऋण, माह-अंत विवरण, बैकअप, अंतर जाँच।'],['ਪਾਠ: ਪ੍ਰੋਫ਼ਾਈਲ, ਮੈਂਬਰ, ਮੌਜੂਦਾ ਡਾਟਾ, ਮੀਟਿੰਗ, ਕਰਜ਼ਾ, ਸੀ.ਆਈ.ਐਫ਼./ਆਰ.ਐਫ਼., ਬੈਂਕ ਕਰਜ਼ਾ, ਮਹੀਨਾ-ਅੰਤ ਵਿਵਰਣ, ਬੈਕਅੱਪ, ਫ਼ਰਕ ਜਾਂਚ।']),
    evidence:[aiT('From this app\'s Video Tutorials page','इस ऐप के वीडियो ट्यूटोरियल पृष्ठ से','ਇਸ ਐਪ ਦੇ ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ ਪੰਨੇ ਤੋਂ')],
    action: aiT('Open Video Tutorials.','वीडियो ट्यूटोरियल खोलें।','ਵੀਡੀਓ ਟਿਊਟੋਰੀਅਲ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('early warning','health score','group health','readiness','evidence register','financial passport','literacy','academy','smartsakhi')) return Object.assign({}, base, {
    answer: aiT('SmartSakhi menu: Health & Early Warnings (0-100 score by a visible formula, plus warnings), Bank Loan Readiness (configurable checklist, not an official bank score), Evidence Register (photos/PDFs linked to records), Member Financial Passport (only with member consent), Notifications, and the Financial Literacy Academy (8 lessons with quizzes).','स्मार्टसखी मेनू: सेहत व पूर्व चेतावनी (दिखने वाले सूत्र से 0-100 स्कोर और चेतावनियाँ), बैंक ऋण तैयारी (बदलने योग्य चेकलिस्ट, बैंक का आधिकारिक स्कोर नहीं), प्रमाण रजिस्टर (रिकॉर्ड से जुड़े फ़ोटो/PDF), सदस्य वित्तीय पासपोर्ट (सदस्य की सहमति से), सूचनाएँ और वित्तीय साक्षरता अकादमी (8 पाठ, प्रश्नोत्तरी)।','ਸਮਾਰਟਸਖੀ ਮੇਨੂ: ਸਿਹਤ ਅਤੇ ਪੂਰਵ ਚੇਤਾਵਨੀ (ਦਿਸਦੇ ਸੂਤਰ ਨਾਲ 0-100 ਸਕੋਰ ਅਤੇ ਚੇਤਾਵਨੀਆਂ), ਬੈਂਕ ਕਰਜ਼ਾ ਤਿਆਰੀ (ਬਦਲਣ ਯੋਗ ਚੈੱਕਲਿਸਟ, ਬੈਂਕ ਦਾ ਅਧਿਕਾਰਤ ਸਕੋਰ ਨਹੀਂ), ਪ੍ਰਮਾਣ ਰਜਿਸਟਰ (ਰਿਕਾਰਡ ਨਾਲ ਜੁੜੀਆਂ ਫ਼ੋਟੋ/PDF), ਮੈਂਬਰ ਵਿੱਤੀ ਪਾਸਪੋਰਟ (ਮੈਂਬਰ ਦੀ ਸਹਿਮਤੀ ਨਾਲ), ਸੂਚਨਾਵਾਂ ਅਤੇ ਵਿੱਤੀ ਸਾਖਰਤਾ ਅਕੈਡਮੀ (8 ਪਾਠ, ਪ੍ਰਸ਼ਨੋਤਰੀ)।'),
    figures: aiT(['No figures are calculated here.'],['यहाँ कोई आँकड़ा नहीं निकाला गया।'],['ਇੱਥੇ ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ।']),
    evidence:[aiT('From this app\'s SmartSakhi screens','इस ऐप के स्मार्टसखी पृष्ठों से','ਇਸ ਐਪ ਦੇ ਸਮਾਰਟਸਖੀ ਪੰਨਿਆਂ ਤੋਂ')],
    action: aiT('Open the SmartSakhi group in the left menu.','बाएँ मेनू में स्मार्टसखी समूह खोलें।','ਖੱਬੇ ਮੇਨੂ ਵਿੱਚ ਸਮਾਰਟਸਖੀ ਸਮੂਹ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा नहीं निकाला गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ')
  });
  if(has('loan health','traffic light','who is late','passbook','whatsapp','voice entry','speak the meeting','bank package','bank ready','photo proof','practice mode','compare groups','year in review','smart tools','reminder')) return Object.assign({}, base, {
    answer: aiT('Smart Tools (left menu): Loan Health (green / amber / red), WhatsApp Passbook (a picture for each member), Speak the Meeting (say names and amounts, check, then post), Bank-Ready Package (one printable page), Photo Proof & Logo, Compare Groups, Year in Review. Practice Mode on the Dashboard lets you try everything without saving.','स्मार्ट टूल्स (बायाँ मेनू): ऋण की सेहत (हरा/पीला/लाल), व्हाट्सऐप पासबुक (हर सदस्य की तस्वीर), बोलकर बैठक भरें (नाम और राशि बोलें, जाँचें, फिर दर्ज करें), बैंक के लिए फ़ाइल, फ़ोटो प्रमाण व लोगो, समूहों की तुलना, साल की झलक। डैशबोर्ड पर अभ्यास मोड में बिना सेव किए सब आज़माएँ।','ਸਮਾਰਟ ਟੂਲਸ (ਖੱਬਾ ਮੇਨੂ): ਕਰਜ਼ੇ ਦੀ ਸਿਹਤ (ਹਰਾ/ਪੀਲਾ/ਲਾਲ), ਵਟਸਐਪ ਪਾਸਬੁੱਕ (ਹਰ ਮੈਂਬਰ ਦੀ ਤਸਵੀਰ), ਬੋਲ ਕੇ ਮੀਟਿੰਗ ਭਰੋ (ਨਾਮ ਅਤੇ ਰਕਮ ਬੋਲੋ, ਜਾਂਚੋ, ਫਿਰ ਦਰਜ ਕਰੋ), ਬੈਂਕ ਲਈ ਫ਼ਾਈਲ, ਫ਼ੋਟੋ ਪ੍ਰਮਾਣ ਅਤੇ ਲੋਗੋ, ਸਮੂਹਾਂ ਦੀ ਤੁਲਨਾ, ਸਾਲ ਦੀ ਝਲਕ। ਡੈਸ਼ਬੋਰਡ ਤੇ ਅਭਿਆਸ ਮੋਡ ਵਿੱਚ ਬਿਨਾਂ ਸੇਵ ਕੀਤੇ ਸਭ ਅਜ਼ਮਾਓ।'),
    figures: aiT(['No figures are calculated here.'],['यहाँ कोई आँकड़ा नहीं निकाला गया।'],['ਇੱਥੇ ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ।']),
    evidence:[aiT('From this app\'s Smart Tools screens','इस ऐप के स्मार्ट टूल्स पृष्ठों से','ਇਸ ਐਪ ਦੇ ਸਮਾਰਟ ਟੂਲਸ ਪੰਨਿਆਂ ਤੋਂ')],
    action: aiT('Open Smart Tools in the left menu.','बाएँ मेनू में स्मार्ट टूल्स खोलें।','ਖੱਬੇ ਮੇਨੂ ਵਿੱਚ ਸਮਾਰਟ ਟੂਲਸ ਖੋਲ੍ਹੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा नहीं निकाला गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਨਹੀਂ ਕੱਢਿਆ ਗਿਆ')
  });
  if(has('daily entries','daily entry','upload entries','excel entries','date wise','datewise','upload savings','upload repayment','upload expenses','transaction upload','दैनिक प्रविष्टि','ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ')) return Object.assign({}, base, {
    answer: aiT('Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.','दैनिक प्रविष्टि अपलोड (बाएँ मेनू → System) से पूरे समय की बचत, निकासी, दिए गए ऋण, वापसी (मूलधन व ब्याज), जुर्माना, खर्च, बैंक जमा, बैंक ब्याज, दान, सीआईएफ प्राप्ति/वापसी और रिवॉल्विंग फंड एक ही एक्सेल शीट से दर्ज होते हैं। शीट डाउनलोड करें, हर प्रविष्टि की एक पंक्ति भरें (तारीख 05-10-2026, प्रविष्टि प्रकार, सदस्य का नाम सूची जैसा ही, राशि, नकद/बैंक), CSV में सेव करें और चुनें। ऐप पहले हर पंक्ति जाँचता है और पंक्ति संख्या के साथ गलती बताता है — सब सही होने और \'Post\' दबाने तक कुछ सेव नहीं होता। फिर तारीख-दर-तारीख सामान्य लेखा इंजन से पोस्ट होता है (हर दिन पहले नकद-आमद फिर नकद-खर्च; निकासी सदस्य के शेष से ज़्यादा नहीं; वापसी ऋण शेष से ज़्यादा नहीं; नकद ऋणात्मक नहीं) और हर तारीख का बैठक रिकॉर्ड भी बन सकता है। नकद बही, बैंक बही, खाता बही, ट्रायल बैलेंस, पासबुक, रजिस्टर, ग्रेडिंग और मासिक विवरण अपने-आप बन जाते हैं। वही फ़ाइल गलती से दो बार पोस्ट नहीं होती। सदस्य पहले से ऐप में होने चाहिए; शुरुआती शेष और पुराने ऋण Bulk Data Import से आते हैं।','ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ ਅੱਪਲੋਡ (ਖੱਬਾ ਮੇਨੂ → System) ਨਾਲ ਪੂਰੇ ਸਮੇਂ ਦੀ ਬੱਚਤ, ਨਿਕਾਸੀ, ਦਿੱਤੇ ਕਰਜ਼ੇ, ਵਾਪਸੀ (ਮੂਲ ਤੇ ਵਿਆਜ), ਜੁਰਮਾਨਾ, ਖਰਚਾ, ਬੈਂਕ ਜਮ੍ਹਾਂ, ਬੈਂਕ ਵਿਆਜ, ਦਾਨ, ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਾਪਤੀ/ਵਾਪਸੀ ਤੇ ਘੁੰਮਦਾ ਫੰਡ ਇੱਕੋ ਐਕਸਲ ਸ਼ੀਟ ਤੋਂ ਦਰਜ ਹੁੰਦੇ ਹਨ। ਸ਼ੀਟ ਡਾਊਨਲੋਡ ਕਰੋ, ਹਰ ਐਂਟਰੀ ਦੀ ਇੱਕ ਕਤਾਰ ਭਰੋ (ਮਿਤੀ 05-10-2026, ਐਂਟਰੀ ਦੀ ਕਿਸਮ, ਮੈਂਬਰ ਦਾ ਨਾਮ ਸੂਚੀ ਵਾਂਗ, ਰਕਮ, ਨਕਦ/ਬੈਂਕ), CSV ਵਿੱਚ ਸੇਵ ਕਰੋ ਤੇ ਚੁਣੋ। ਐਪ ਪਹਿਲਾਂ ਹਰ ਕਤਾਰ ਜਾਂਚਦੀ ਹੈ ਤੇ ਕਤਾਰ ਨੰਬਰ ਸਮੇਤ ਗਲਤੀ ਦੱਸਦੀ ਹੈ — ਸਭ ਸਹੀ ਹੋਣ ਤੇ \'Post\' ਦਬਾਉਣ ਤੱਕ ਕੁਝ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ। ਫਿਰ ਮਿਤੀ-ਦਰ-ਮਿਤੀ ਆਮ ਲੇਖਾ ਇੰਜਣ ਰਾਹੀਂ ਪੋਸਟ ਹੁੰਦਾ ਹੈ ਅਤੇ ਹਰ ਮਿਤੀ ਦਾ ਮੀਟਿੰਗ ਰਿਕਾਰਡ ਵੀ ਬਣ ਸਕਦਾ ਹੈ। ਨਕਦ ਬਹੀ, ਬੈਂਕ ਬਹੀ, ਖਾਤਾ ਬਹੀ, ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ, ਪਾਸਬੁੱਕ, ਰਜਿਸਟਰ, ਗ੍ਰੇਡਿੰਗ ਤੇ ਮਾਸਿਕ ਵਿਵਰਣ ਆਪਣੇ-ਆਪ ਬਣ ਜਾਂਦੇ ਹਨ। ਇੱਕੋ ਫ਼ਾਈਲ ਗਲਤੀ ਨਾਲ ਦੋ ਵਾਰ ਪੋਸਟ ਨਹੀਂ ਹੁੰਦੀ।'),
    figures: aiT(['Entry types: Savings, Withdrawal, Loan Given, Repayment, Fine, Expense, Bank Deposit, Bank Withdrawal, Bank Interest, Donation, Other Income, CIF Received, CIF Repayment, RF Received, Attendance.'],['प्रविष्टि प्रकार: बचत, निकासी, ऋण दिया, वापसी, जुर्माना, खर्च, बैंक जमा, बैंक से निकासी, बैंक ब्याज, दान, अन्य आय, उपस्थिति।'],['ਐਂਟਰੀ ਦੀਆਂ ਕਿਸਮਾਂ: ਬੱਚਤ, ਨਿਕਾਸੀ, ਕਰਜ਼ਾ ਦਿੱਤਾ, ਵਾਪਸੀ, ਜੁਰਮਾਨਾ, ਖਰਚਾ, ਬੈਂਕ ਜਮ੍ਹਾਂ, ਬੈਂਕ ਤੋਂ ਨਿਕਾਸੀ, ਬੈਂਕ ਵਿਆਜ, ਦਾਨ, ਹੋਰ ਆਮਦਨ, ਹਾਜ਼ਰੀ।']),
    evidence:[aiT('From this app\'s Daily Entries Upload screen','इस ऐप के Daily Entries Upload पृष्ठ से','ਇਸ ਐਪ ਦੇ Daily Entries Upload ਪੰਨੇ ਤੋਂ')],
    action: aiT('Open Daily Entries Upload and download the Excel sheet.','Daily Entries Upload खोलें और एक्सेल शीट डाउनलोड करें।','Daily Entries Upload ਖੋਲ੍ਹੋ ਅਤੇ ਐਕਸਲ ਸ਼ੀਟ ਡਾਊਨਲੋਡ ਕਰੋ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया','ਇਸ ਐਪ ਦੀ ਸਹਾਇਤਾ ਸਮੱਗਰੀ ਤੋਂ ਨਿਰਦੇਸ਼ — ਕੋਈ ਅੰਕੜਾ ਗਣਨਾ ਨਹੀਂ ਕੀਤਾ ਗਿਆ')
  });
  if(has('monthly statement','monthly member statement','consolidated monthly','print all members','print statement','मासिक विवरण','समेकित')) return Object.assign({}, base, {
    answer: aiT('Monthly Member Statements (left menu → Statements) is the printable monthly record. Choose the Financial Year and Month, click Generate Monthly Statements, then View/Print each member or use Print All Members.','मासिक सदस्य विवरण (बाएँ मेनू → Statements) मुद्रण योग्य मासिक अभिलेख है। वित्तीय वर्ष और माह चुनें, Generate Monthly Statements दबाएँ, फिर हर सदस्य को देखें/प्रिंट करें या Print All Members उपयोग करें।'),
    figures: aiT(['Figures are read strictly as at the month-end from the books — never today\'s balances.','Each member: savings, every loan (principal and interest separate), transactions, month-end position.','Consolidated statement: savings and loan summary, CIF/RF/Bank loans shown separately, Receipts & Payments, control checks, signatures.','Print All runs validation first; History records Generated / Printed / Shared / Sent separately.'],['आँकड़े माह-अंत की स्थिति के अनुसार बही से पढ़े जाते हैं — आज के शेष से कभी नहीं।','प्रत्येक सदस्य: बचत, हर ऋण (मूलधन और ब्याज अलग), लेन-देन, माह-अंत स्थिति।','समेकित विवरण: बचत एवं ऋण सारांश, सीआईएफ/आरएफ/बैंक ऋण अलग, प्राप्ति-भुगतान, नियंत्रण जाँच, हस्ताक्षर।','Print All पहले जाँच चलाता है; इतिहास में Generated / Printed / Shared / Sent अलग दर्ज होते हैं।']),
    evidence:[aiT('From this app\'s Monthly Member Statements instructions','इस ऐप के मासिक सदस्य विवरण निर्देशों से')],
    action: aiT('Open Monthly Member Statements.','मासिक सदस्य विवरण खोलें।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया')});
  if(has('upload','import','migrate','migration','existing data','existing shg','already running','already in existence','old records','old data','excel','csv','template','अपलोड','आयात','मौजूदा डेटा','पुराना डेटा','पुराने रिकॉर्ड','एक्सेल') && has('data','shg','group','member','loan','saving','template','excel','csv','file','upload','डेटा','समूह','सदस्य','ऋण','बचत','फ़ाइल','अपलोड')) return Object.assign({}, base, {
    answer: aiT('To bring in an SHG that is already running, open Bulk Data Import (📥) in the left menu, download the templates (one Excel file or four CSVs) and follow these steps in order:','पहले से चल रहे एसएचजी का डेटा लाने के लिए बाएँ मेनू में Bulk Data Import (📥) खोलें, टेम्पलेट (एक Excel फ़ाइल या चार CSV) डाउनलोड करें और इन चरणों को क्रम से करें:'),
    figures: aiT(MIGRATION_STEPS_EN, MIGRATION_STEPS_HI),
    evidence:[aiT('From this app\'s own Bulk Data Import instructions (menu 📥 Bulk Data Import)','इस ऐप के अपने Bulk Data Import निर्देशों से (मेनू 📥 Bulk Data Import)')],
    action: aiT('Open Bulk Data Import and click "Download all templates".','Bulk Data Import खोलें और "Download all templates" दबाएँ।'),
    confidence: aiT('Instructions from this app\'s Help content — no figures are calculated','इस ऐप की सहायता सामग्री से निर्देश — कोई आँकड़ा गणना नहीं किया गया')});

  if(has('cash','नकद','कैश') && !has('bank','बैंक')) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} currently has ${rupee(c.cash)} in cash.`, `${c.shgName} के पास वर्तमान में ${rupee(c.cash)} नकद है।`),
    figures:[aiT('Cash in hand: ','हाथ में नकद: ')+rupee(c.cash)],
    evidence:[aiT('From the Cash Book (accountBalance("CASH")) as on ','कैश बुक से (accountBalance("CASH")) दिनांक ')+fmtDate(c.asOf)]});
  if(has('bank balance','money in bank','बैंक बैलेंस','बैंक शेष') || (has('bank','बैंक') && has('balance','how much','money','शेष','कितना'))) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} currently has ${rupee(c.bank)} in the bank.`, `${c.shgName} के पास वर्तमान में बैंक में ${rupee(c.bank)} है।`),
    figures:[aiT('Bank balance: ','बैंक शेष: ')+rupee(c.bank)],
    evidence:[aiT('From the Bank Book (accountBalance("BANK")) as on ','बैंक बुक से (accountBalance("BANK")) दिनांक ')+fmtDate(c.asOf)]});
  if(has('upi')) return Object.assign({}, base, {
    answer: aiT(`The UPI account balance is ${rupee(c.upi)}. UPI collections/payments are posted directly into the Bank account in this app, so this figure is normally zero unless a legacy UPI balance exists.`, `यूपीआई खाते का शेष ${rupee(c.upi)} है। इस ऐप में यूपीआई संग्रह/भुगतान सीधे बैंक खाते में पोस्ट होते हैं, इसलिए यह आँकड़ा सामान्यतः शून्य रहता है, जब तक कोई पुराना यूपीआई शेष न हो।`),
    figures:[aiT('UPI balance: ','यूपीआई शेष: ')+rupee(c.upi)]});
  if((has('overdue','who has outstanding','outstanding loan','बकाया','अतिदेय') ) && has('loan','instalment','installment','repayment','due','ऋण','किस्त')) {
    if(!c.overdue.length) return Object.assign({}, base, {answer:aiT('No member currently has an overdue loan instalment.','फिलहाल किसी भी सदस्य की ऋण किस्त बकाया नहीं है।'), figures:[aiT('Overdue loans: 0','बकाया ऋण: 0')]});
    const top = c.overdue.slice(0,10);
    return Object.assign({}, base, {
      answer: aiT(`${c.overdue.length} loan(s) have an overdue amount, totalling ${rupee(c.overdueTotal)}.`, `${c.overdue.length} ऋण(ों) पर बकाया राशि है, कुल ${rupee(c.overdueTotal)}।`),
      figures: top.map(r=>r.memberName+' — '+aiT('Loan','ऋण')+' '+r.loan.id+': '+rupee(r.totalDue)+' '+aiT('due (Principal','बकाया (मूलधन')+' '+rupee(r.totalPrincipalDue)+' + '+aiT('Interest','ब्याज')+' '+rupee(r.totalInterestDue)+')'),
      evidence:[aiT('Calculated loan-wise via memberDueInfos(), the same function used in the Meeting module and Loan Register','memberDueInfos() के माध्यम से ऋण-वार गणना की गई — वही फ़ंक्शन जो मीटिंग मॉड्यूल और ऋण रजिस्टर में उपयोग होता है')],
      observation: c.overdue.length>top.length ? aiT('Showing the top 10 of '+c.overdue.length+' — see Loan Recovery Assistant for the full list.', 'कुल '+c.overdue.length+' में से शीर्ष 10 दिखाए गए — पूरी सूची के लिए ऋण वसूली सहायक देखें।') : undefined,
      action: aiT('Open the Loan Recovery Assistant for follow-up suggestions for each member.','प्रत्येक सदस्य के लिए अनुवर्ती सुझावों हेतु ऋण वसूली सहायक खोलें।')});
  }
  if(has('total loan','loan outstanding','कुल ऋण','ऋण बकाया') || (has('loan','ऋण') && has('shg','total','current','कुल','वर्तमान'))) return Object.assign({}, base, {
    answer: aiT(`Total outstanding on active member loans is ${rupee(c.totalLoanOutstanding)} across ${c.activeLoans.length} active loan(s).`, `सक्रिय सदस्य ऋणों पर कुल बकाया ${rupee(c.totalLoanOutstanding)} है, ${c.activeLoans.length} सक्रिय ऋण(ों) में।`),
    figures:[aiT('Total loan outstanding: ','कुल ऋण बकाया: ')+rupee(c.totalLoanOutstanding), aiT('Active loans: ','सक्रिय ऋण: ')+c.activeLoans.length],
    evidence:[aiT('Sum of loanOutstanding(loanId).principal over every non-closed loan','हर सक्रिय (बंद न हुए) ऋण पर loanOutstanding(loanId).principal का योग')]});
  if(has('savings','बचत') && has('total','how much','कुल','कितनी')) return Object.assign({}, base, {
    answer: aiT(`Total member savings held by the SHG is ${rupee(c.totalSavings)} across ${c.activeMemberCount} active member(s).`, `एसएचजी के पास कुल सदस्य बचत ${rupee(c.totalSavings)} है, ${c.activeMemberCount} सक्रिय सदस्य(ओं) में।`),
    figures:[aiT('Total savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Active members: ','सक्रिय सदस्य: ')+c.activeMemberCount],
    evidence:[aiT('Sum of memberSavingsBalance(id) for every active member','हर सक्रिय सदस्य के लिए memberSavingsBalance(id) का योग')]});
  if(has('income','आय') && has('month','this month','माह','इस माह')) {
    const from = c.ym+'-01', to = todayStr();
    const mIe = incomeExpenditure(from, to);
    return Object.assign({}, base, {answer: aiT(`Income recorded so far this month (${c.ym}) is ${rupee(mIe.income)}, against expenditure of ${rupee(mIe.expenditure)}.`, `इस माह (${c.ym}) अब तक दर्ज आय ${rupee(mIe.income)} है, जबकि व्यय ${rupee(mIe.expenditure)} है।`),
      figures:[aiT('Income (month): ','आय (माह): ')+rupee(mIe.income), aiT('Expenditure (month): ','व्यय (माह): ')+rupee(mIe.expenditure), aiT('Surplus/(Deficit): ','अधिशेष/(घाटा): ')+rupee(mIe.surplus)],
      evidence:[aiT('From incomeExpenditure(), the same function behind Financial Statements','incomeExpenditure() से, जो वित्तीय विवरण के पीछे भी वही फ़ंक्शन है')]});
  }
  if(has('meeting','collection','counted','मीटिंग','संग्रह','गिनती') && has('difference','mismatch','not match','not tally','discrepancy','अंतर','बेमेल','फर्क')) {
    const withDiff = DB.meetings.filter(mt=>mt.actualReceived!=null).map(mt=>{
      const entryTotal = Math.round((mt.totals.savings+mt.totals.principal+mt.totals.interest+mt.totals.fines)*100)/100;
      const diff = Math.round((mt.actualReceived-entryTotal)*100)/100;
      return {mt, entryTotal, diff};
    }).filter(x=>x.diff!==0).sort((a,b)=>b.mt.date<a.mt.date?-1:1);
    if(!withDiff.length) return Object.assign({}, base, {answer: aiT('No meeting shows a difference between cash actually counted and what was entered — every meeting with a counted amount reconciles exactly.','किसी भी मीटिंग में गिने गए नकद और दर्ज प्रविष्टियों के बीच कोई अंतर नहीं है — गिनती वाली हर मीटिंग पूरी तरह मेल खाती है।')});
    const top = withDiff.slice(0,10);
    return Object.assign({}, base, {
      answer: aiT(`${withDiff.length} meeting(s) show a counted-vs-entries difference, totalling ${rupee(top.reduce((s,x)=>s+Math.abs(x.diff),0))} on the meetings shown below.`, `${withDiff.length} मीटिंग(ओं) में गिनती और प्रविष्टियों के बीच अंतर है।`),
      figures: top.map(x=>fmtDate(x.mt.date)+' — Entries total '+rupee(x.entryTotal)+', Counted '+rupee(x.mt.actualReceived)+', Difference '+rupee(x.diff)+' ('+x.mt.id+')'),
      evidence:[aiT('Computed as Meeting.actualReceived − (savings+principal+interest+fines), the same reconciliation shown when the meeting was posted','मीटिंग पोस्ट करते समय दिखाई गई उसी सुलह गणना से — Meeting.actualReceived − (savings+principal+interest+fines)')],
      action: aiT('Open the meeting in Meetings → Details to see the entry-wise breakup and correct whichever entry caused the difference.','मीटिंग में गई गलत प्रविष्टि को ठीक करने के लिए मीटिंग्स → विवरण खोलें।')});
  }
  if(has('difference','mismatch','not match','not tally','discrepancy','अंतर','बेमेल','फर्क') && !has('trial balance','तलपट')) {
    const meetingDiffs = DB.meetings.filter(mt=>mt.actualReceived!=null).filter(mt=>{
      const entryTotal = mt.totals.savings+mt.totals.principal+mt.totals.interest+mt.totals.fines;
      return Math.round((mt.actualReceived-entryTotal)*100)/100 !== 0;
    }).length;
    const parts = [];
    if(c.tb.diff!==0) parts.push(aiT('Trial Balance is out by '+rupee(Math.abs(c.tb.diff)), 'तलपट में '+rupee(Math.abs(c.tb.diff))+' का अंतर है'));
    if(meetingDiffs>0) parts.push(aiT(meetingDiffs+' meeting(s) have a counted-vs-entries difference', meetingDiffs+' मीटिंग(ओं) में गिनती-प्रविष्टि अंतर है'));
    if(c.dqRed>0) parts.push(aiT(c.dqRed+' critical Data Quality issue(s) — several are exactly this kind of mismatch', c.dqRed+' गंभीर डेटा गुणवत्ता समस्याएँ'));
    if(!parts.length) return Object.assign({}, base, {answer: aiT('No difference or mismatch was found anywhere this app checks — Trial Balance is matched, every meeting with a counted amount reconciles, and Data Quality Check shows no critical issues.','इस ऐप द्वारा जाँची गई किसी भी जगह कोई अंतर/बेमेल नहीं मिला — तलपट मेल खाता है, गिनती वाली हर मीटिंग सुलझी हुई है, और डेटा गुणवत्ता जाँच में कोई गंभीर समस्या नहीं है।')});
    return Object.assign({}, base, {
      answer: aiT('Here is every difference/mismatch this app currently finds: '+parts.join('; ')+'.', 'इस ऐप को मिले सभी अंतर/बेमेल: '+parts.join('; ')+'।'),
      figures: c.dq.filter(i=>i.sev==='red').slice(0,10).map(i=>'['+i.sev.toUpperCase()+'] '+i.text+(i.fix?(' → '+i.fix):'')),
      evidence:[aiT('Cross-checked from generateTrialBalance(), each meeting\'s own actualReceived vs entries, and runDataQuality() — the same functions behind Trial Balance, Meetings and Data Quality Check','generateTrialBalance(), हर मीटिंग के actualReceived बनाम प्रविष्टियाँ, और runDataQuality() से क्रॉस-चेक किया गया')],
      action: aiT('Open Data Quality Check for the full list with a suggested fix for each item, or ask "why is the Trial Balance not matching" / "meeting collection difference" for more detail on either.','हर मद के लिए सुझाए गए सुधार सहित पूरी सूची हेतु डेटा गुणवत्ता जाँच खोलें।')});
  }
  if(has('trial balance','तलपट') && has('why','not match','mismatch','wrong','not matching','not balanced','क्यों','मेल नहीं','बेमेल')) return Object.assign({}, base, {
    answer: c.tb.diff===0 ? aiT('The Trial Balance is matched — Total Debit equals Total Credit.','तलपट (Trial Balance) मेल खा रहा है — कुल डेबिट, कुल क्रेडिट के बराबर है।') : aiT(`The Trial Balance does not match by ${rupee(Math.abs(c.tb.diff))}. This should never happen since every voucher enforces equal debit and credit at the time of posting.`, `तलपट (Trial Balance) ${rupee(Math.abs(c.tb.diff))} से मेल नहीं खा रहा। ऐसा कभी नहीं होना चाहिए, क्योंकि हर वाउचर पोस्ट करते समय डेबिट-क्रेडिट बराबर होना अनिवार्य है।`),
    figures:[aiT('Total Debit: ','कुल डेबिट: ')+rupee(c.tb.totalDr), aiT('Total Credit: ','कुल क्रेडिट: ')+rupee(c.tb.totalCr), aiT('Difference: ','अंतर: ')+rupee(c.tb.diff)],
    observation: c.tb.diff!==0 ? aiT('A mismatch usually points to a corrupted backup restore or a manually edited data file rather than normal data entry.','बेमेल आमतौर पर खराब बैकअप पुनर्स्थापना या मैन्युअल रूप से संपादित डेटा फ़ाइल की ओर इशारा करता है, सामान्य डेटा प्रविष्टि की ओर नहीं।') : undefined,
    action: c.tb.diff!==0 ? aiT('Open Data Quality Check for the specific record(s) involved, or restore your last known-good backup.','संबंधित रिकॉर्ड(ों) के लिए डेटा गुणवत्ता जाँच खोलें, या अपना अंतिम सही बैकअप पुनर्स्थापित करें।') : undefined});
  if(has('transactions above','बड़े लेनदेन') || (has('transaction','लेनदेन') && has('10,000','10000','above','large','से अधिक'))) {
    const big = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.amount>10000).sort((a,b)=>b.amount-a.amount).slice(0,15);
    return Object.assign({}, base, {answer: big.length? aiT(big.length+' transaction(s) above ₹10,000 found.', '₹10,000 से अधिक के '+big.length+' लेनदेन मिले।') : aiT('No transaction above ₹10,000 was found.','₹10,000 से अधिक का कोई लेनदेन नहीं मिला।'),
      figures: big.map(t=>fmtDate(t.date)+' — '+t.type+': '+rupee(t.amount)+' ('+t.voucherNo+')')});
  }
  if(has('not paid','have not paid','who has not paid','जमा नहीं','जिन्होंने जमा नहीं') && has('month','this month','माह','इस माह')) {
    const from = c.ym+'-01', to = todayStr();
    const paidIds = new Set(DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS').map(t=>t.memberId));
    const notPaid = activeMembers().filter(m=>!paidIds.has(m.id));
    return Object.assign({}, base, {answer: notPaid.length? aiT(notPaid.length+' active member(s) have not made a savings entry this month ('+c.ym+').', c.ym+' में '+notPaid.length+' सक्रिय सदस्य(ओं) ने अभी तक बचत प्रविष्टि नहीं की है।') : aiT('Every active member has made a savings entry this month.','हर सक्रिय सदस्य ने इस माह बचत प्रविष्टि कर दी है।'),
      figures: notPaid.map(m=>m.name)});
  }
  if(has('bank manager','summary for the bank','बैंक मैनेजर')) return Object.assign({}, base, {
    answer: aiT(`Here is a quick summary for a bank manager briefing: Members ${c.activeMemberCount}, Total Savings ${rupee(c.totalSavings)}, Loan Outstanding ${rupee(c.totalLoanOutstanding)}, Cash ${rupee(c.cash)}, Bank ${rupee(c.bank)}, CIF Outstanding ${rupee(c.cifOutstanding)}.`, `बैंक मैनेजर के लिए संक्षिप्त सारांश: सदस्य ${c.activeMemberCount}, कुल बचत ${rupee(c.totalSavings)}, ऋण बकाया ${rupee(c.totalLoanOutstanding)}, नकद ${rupee(c.cash)}, बैंक ${rupee(c.bank)}, सीआईएफ बकाया ${rupee(c.cifOutstanding)}।`),
    action: aiT('Use AI Report Writer → "Bank Manager Briefing" for a printable version.','मुद्रण योग्य संस्करण हेतु एआई रिपोर्ट लेखक → "बैंक मैनेजर ब्रीफिंग" का उपयोग करें।')});
  if(has('financial position','explain the financial','वित्तीय स्थिति')) return Object.assign({}, base, {
    answer: aiT(`${c.shgName} holds ${rupee(c.cash+c.bank)} in cash+bank, has lent out ${rupee(c.totalLoanOutstanding)} to members (against ${rupee(c.totalSavings)} in member savings), and carries ${rupee(c.cifOutstanding)} of outstanding CIF liability. Total Corpus (own funds) is ${rupee(c.corpus.total)}.`, `${c.shgName} के पास नकद+बैंक में ${rupee(c.cash+c.bank)} है, सदस्यों को ${rupee(c.totalLoanOutstanding)} ऋण दिया गया है (सदस्य बचत ${rupee(c.totalSavings)} की तुलना में), और ${rupee(c.cifOutstanding)} सीआईएफ देयता बकाया है। कुल कॉर्पस (अपनी निधि) ${rupee(c.corpus.total)} है।`),
    figures:[aiT('Cash+Bank: ','नकद+बैंक: ')+rupee(c.cash+c.bank), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding), aiT('Savings: ','बचत: ')+rupee(c.totalSavings), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding), aiT('Total Corpus: ','कुल कॉर्पस: ')+rupee(c.corpus.total)],
    evidence:[aiT('calculateCorpus() cross-checked by two independent formulas — see the Corpus screen','calculateCorpus() दो स्वतंत्र सूत्रों से क्रॉस-चेक किया गया — कॉर्पस स्क्रीन देखें')]});
  if(has('what data is missing','what is missing','data missing','डेटा गायब','क्या डेटा कमी')) {
    if(!c.dq.length) return Object.assign({}, base, {answer:aiT('No missing or inconsistent data was found by the Data Quality engine.','डेटा गुणवत्ता इंजन को कोई गायब या असंगत डेटा नहीं मिला।')});
    return Object.assign({}, base, {answer:aiT(c.dq.length+' data item(s) need attention ('+c.dqRed+' critical, '+c.dqAmber+' warning).', c.dq.length+' डेटा मद(ों) पर ध्यान देना है ('+c.dqRed+' गंभीर, '+c.dqAmber+' चेतावनी)।'),
      figures:c.dq.slice(0,10).map(i=>'['+i.sev.toUpperCase()+'] '+i.text), action:aiT('Open Data Quality Auditor for the full list with suggested corrections.','सुझाए गए सुधारों सहित पूरी सूची के लिए डेटा गुणवत्ता ऑडिटर खोलें।')});
  }
  if(has('graded this month','can this shg be graded','ready for grading','ग्रेड','ग्रेडिंग')) return Object.assign({}, base, {
    answer: c.grading.gradePending ? aiT('Not yet — grading is Pending because critical data-quality issues exist. Resolve them first.','अभी नहीं — गंभीर डेटा-गुणवत्ता समस्याओं के कारण ग्रेडिंग लंबित है। पहले उन्हें ठीक करें।') : aiT(`Yes. This month's calculated grade is ${c.grading.grade} (${c.grading.overall.toFixed(1)}%).`, `हाँ। इस माह की गणना की गई ग्रेड ${c.grading.grade} (${c.grading.overall.toFixed(1)}%) है।`),
    figures:[aiT('Critical data-quality issues: ','गंभीर डेटा-गुणवत्ता समस्याएँ: ')+c.dqRed],
    action: aiT('See the Grading Assistant for the indicator-wise breakdown.','संकेतक-वार विवरण के लिए ग्रेडिंग सहायक देखें।')});
  if(has('panchsutra','five pillar','five pillars','पंचसूत्र')) {
    const ps = computePanchsutraRange(c.ym, 6);
    const periodLabel = ps.months.length>1 ? (monthLabel(ps.fromYm)+' – '+monthLabel(ps.toYm)) : monthLabel(ps.toYm);
    return Object.assign({}, base, {
      answer: aiT(`Averaged over the last ${ps.months.length} month(s) (${periodLabel}), this SHG's overall Panchsutra score is ${ps.overall.toFixed(1)}%.`, `पिछले ${ps.months.length} माह(ों) (${periodLabel}) के औसत में, इस एसएचजी का समग्र पंचसूत्र स्कोर ${ps.overall.toFixed(1)}% है।`),
      figures: ps.sutras.map(s=>s.label+': '+s.value.toFixed(1)+'%'),
      evidence:[aiT('From computePanchsutraRange() — the same rolling last-6-months view shown on the Dashboard. For one specific month instead, use the picker on the SHG Grading screen.','computePanchsutraRange() से — डैशबोर्ड पर दिखाई गई वही पिछले 6 माह की चलंत (rolling) गणना। किसी एक विशेष माह के लिए एसएचजी ग्रेडिंग स्क्रीन पर दिया गया चयनकर्ता उपयोग करें।')],
      action: aiT('Open the Dashboard for the chart, or SHG Grading → "Panchsutra — Specific Month" for a single month.','चार्ट के लिए डैशबोर्ड खोलें, या किसी एक माह के लिए एसएचजी ग्रेडिंग → "पंचसूत्र — विशिष्ट माह" खोलें।')});
  }
  if((has('register','registers','book','books','रजिस्टर','बही') ) && has('which','what','list','available','कौन','कौन से','सूची')) return Object.assign({}, base, {
    answer: aiT('This app auto-prepares all 15 standard DAY-NRLM SHG Books/Registers from your own entries: Members Register, Minutes Book, Savings Register, Internal Loan Register, Loan Repayment Register, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset Register, Receipts & Payments Account, Income & Expenditure Account, Trial Balance, Balance Sheet, and Loan/CIF Register — plus the additional Meeting, Attendance, Interest and Pass Book registers. Every one can be viewed, printed or shared.', 'यह ऐप आपकी अपनी प्रविष्टियों से सभी 15 मानक DAY-NRLM एसएचजी बहियाँ/रजिस्टर स्वतः तैयार करता है — सदस्य रजिस्टर, कार्यवृत्त पुस्तिका, बचत रजिस्टर, आंतरिक ऋण रजिस्टर, ऋण वापसी रजिस्टर, कैश बुक, बैंक बुक, जनरल लेजर, सदस्य-वार लेजर, स्टॉक/परिसंपत्ति रजिस्टर, प्राप्ति एवं भुगतान खाता, आय एवं व्यय खाता, तलपट, तुलन पत्र, और ऋण/सीआईएफ रजिस्टर — साथ ही अतिरिक्त मीटिंग, उपस्थिति, ब्याज और पास बुक रजिस्टर। हर एक को देखा, मुद्रित या साझा किया जा सकता है।'),
    action: aiT('Open Registers (Printable) from the left menu — each one has View, Share and Print buttons.','बाईं मेनू से रजिस्टर (मुद्रण योग्य) खोलें — हर एक में देखें, साझा करें और मुद्रित करें बटन हैं।')});
  if(has('due','overdue','pending') && has('cc','cash credit','term loan','bank loan','tl','बैंक ऋण')) {
    const dueList = bankLoanDueReminders();
    if(!dueList.length) return Object.assign({}, base, {answer: aiT('No Bank Loan/CC instalment or interest is currently due.','फिलहाल कोई बैंक ऋण/सीसी किस्त या ब्याज देय नहीं है।')});
    return Object.assign({}, base, {
      answer: aiT(`${dueList.length} Bank Loan/CC facility(ies) currently have an instalment or interest due.`, `${dueList.length} बैंक ऋण/सीसी सुविधा(ओं) पर वर्तमान में किस्त या ब्याज देय है।`),
      figures: dueList.map(d=>(d.loan.type==='TL'?'Term Loan ':'Cash Credit ')+d.loan.id+' (A/c '+(d.loan.loanAccountNo||'—')+') — '+(d.overdueDays>0?(d.overdueDays+' day(s) overdue'):'due today')+', was due '+fmtDate(d.loan.nextDueDate)),
      evidence:[aiT('From bankLoanDueReminders() — the same banner shown on every screen until the deposit/repayment is posted.','bankLoanDueReminders() से — हर स्क्रीन पर दिखाई गई वही चेतावनी, जब तक जमा/वापसी पोस्ट न हो।')],
      action: aiT('Open Bank Loan to SHG to record the deposit/repayment.','जमा/वापसी दर्ज करने हेतु बैंक ऋण से एसएचजी खोलें।')});
  }
  return Object.assign({}, base, {
    answer: aiT('I don\'t have a ready answer for that yet using this app\'s current rules. Try asking about cash, bank, savings, loan outstanding, overdue members, income/expenditure, Trial Balance, grading, Panchsutra, registers, or Bank Loan/CC due dates — or open the relevant screen from the left menu.','इस ऐप के मौजूदा नियमों के साथ मेरे पास इसका तैयार उत्तर नहीं है। नकद, बैंक, बचत, ऋण बकाया, बकाया सदस्यों, आय/व्यय, तलपट, ग्रेडिंग, पंचसूत्र, रजिस्टर, या बैंक ऋण/सीसी देय तिथि के बारे में पूछकर देखें — या बाईं मेनू से संबंधित स्क्रीन खोलें।'),
    confidence:'—'});
}
function viewAIAsk(){
  let html = `<div class="section-title"><h2>💬 ${aiT('Ask AI','एआई से पूछें')}</h2></div>`;
  html += `<div class="msg info">${aiT('Ask a plain-language question about this SHG\'s own recorded data. Answers are calculated only from this app\'s stored records and functions — nothing is invented.','इस एसएचजी के अपने दर्ज डेटा के बारे में सरल भाषा में प्रश्न पूछें। उत्तर केवल इस ऐप के संग्रहीत रिकॉर्ड और फ़ंक्शनों से गणना किए जाते हैं — कुछ भी गढ़ा नहीं जाता।')}</div>`;
  html += `<div class="card"><form onsubmit="return aiAskSubmit(event)">
    <div class="row"><div class="field" style="flex:3"><input name="q" id="aiAskInput" placeholder="${aiT('e.g. Who has overdue loans?','जैसे: किसका ऋण बकाया है?')}" autocomplete="off"></div>
    <button class="btn" type="submit">${aiT('Ask','पूछें')}</button>${aiVoiceButtonsHTML()}</div>
  </form></div>`;
  if(AI_CHAT.length){
    html += `<div class="card"><h3>${aiT('Conversation','बातचीत')}</h3>`;
    AI_CHAT.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--line)"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(c.q)}</div>${aiRenderResponse(c.r)}</div>`;
    });
    html += `</div>`;
  }
  const quick = [
    ['How much cash does the SHG have?','एसएचजी के पास कितना नकद है?'],
    ['Who has outstanding loans?','किसका ऋण बकाया है?'],
    ['Which members have overdue instalments?','किन सदस्यों की किस्तें बकाया हैं?'],
    ['What was the income this month?','इस माह की आय कितनी थी?'],
    ['What is the total savings?','कुल बचत कितनी है?'],
    ['Why is the Trial Balance not matching?','तलपट मेल क्यों नहीं खा रहा?'],
    ['Are there any differences or mismatches in my data?','मेरे डेटा में कोई अंतर या बेमेल है?'],
    ['Which members have not paid this month?','इस माह किन सदस्यों ने जमा नहीं किया?'],
    ['Explain the financial position of this SHG.','इस एसएचजी की वित्तीय स्थिति समझाएँ।'],
    ['What data is missing?','कौन सा डेटा गायब है?'],
    ['Can this SHG be graded this month?','क्या इस एसएचजी की इस माह ग्रेडिंग हो सकती है?'],
    ['What is our Panchsutra score?','हमारा पंचसूत्र स्कोर क्या है?'],
    ['Is any Bank Loan/CC instalment due?','क्या कोई बैंक ऋण/सीसी किस्त देय है?']
  ];
  html += aiCard(aiT('Try asking…','यह पूछ कर देखें…'), `<div class="row" style="flex-wrap:wrap">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiAskQuick('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>`);
  return html;
}
function aiAskSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiAskInput');
  const q = inp.value;
  if(!q.trim()) return false;
  aiAskProcess(q);
  setTimeout(()=>{ const el=document.getElementById('aiAskInput'); if(el) el.focus(); },0);
  return false;
}
function aiAskQuick(q){ aiAskProcess(q); }
// Global "Ask AI" entry point — a floating button visible on every screen (not just the Help
// Assistant), so a question can be asked without first navigating away from whatever screen is
// open. It reuses the exact same aiAskProcess()/aiAsk() engine as the full Ask AI screen (Local
// AI answers immediately from the app's own data; External AI, if configured, enriches it after
// consent) — this is only a shortcut to that same answer, never a second/different AI path.
function openAiQuickAsk(){ openModal(aiQuickAskModalHTML()); setTimeout(()=>{ const el=document.getElementById('aiQuickAskInput'); if(el) el.focus(); },0); }
function aiQuickAskModalHTML(){
  const last = AI_CHAT.length ? AI_CHAT[AI_CHAT.length-1] : null;
  const quick = [
    ['How much cash does the SHG have?','एसएचजी के पास कितना नकद है?'],
    ['Who has outstanding loans?','किसका ऋण बकाया है?'],
    ['What is the total savings?','कुल बचत कितनी है?'],
    ['Can this SHG be graded this month?','क्या इस एसएचजी की इस माह ग्रेडिंग हो सकती है?']
  ];
  return `<button class="close" onclick="closeModal()">×</button><h3>💬 ${aiT('Ask AI','एआई से पूछें')}</h3>
    <p class="hint">${aiT('Ask a plain-language question about this SHG\'s own recorded data, from anywhere in the app.','ऐप में कहीं से भी, इस एसएचजी के अपने दर्ज डेटा के बारे में सरल भाषा में प्रश्न पूछें।')}</p>
    <form onsubmit="return aiQuickAskSubmit(event)">
      <div class="row"><div class="field" style="flex:3"><input name="q" id="aiQuickAskInput" placeholder="${aiT('e.g. Who has overdue loans?','जैसे: किसका ऋण बकाया है?')}" autocomplete="off"></div>
      <button class="btn" type="submit">${aiT('Ask','पूछें')}</button></div>
    </form>
    <div class="row" style="flex-wrap:wrap;margin-top:8px">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiQuickAskUse('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>
    ${last ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--line)"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:8px">${esc(last.q)}</div>${aiRenderResponse(last.r)}</div>` : ''}
    <p class="hint" style="margin-top:8px">${aiT('For the full conversation history, open Help Assistant → Ask AI.','पूरी बातचीत के लिए, सहायता सहायक → एआई से पूछें खोलें।')}</p>`;
}
// Only refreshes the quick-ask modal's content if it is still the modal currently open — if the
// user closed it (or opened something else) before External AI responded, this is a no-op rather
// than popping the modal back up or clobbering whatever is open now.
function aiQuickAskRefresh(){ if(document.getElementById('aiQuickAskInput')!==null) openModal(aiQuickAskModalHTML()); }
function aiQuickAskSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiQuickAskInput');
  const q = inp ? inp.value : '';
  if(!q.trim()) return false;
  aiQuickAskProcess(q);
  return false;
}
function aiQuickAskUse(q){ aiQuickAskProcess(q); }
function aiQuickAskProcess(q){
  const entry = {q, r: aiAsk(q)};
  entry.r.source = 'local';
  AI_CHAT.push(entry);
  openModal(aiQuickAskModalHTML());
  if(aiExternalConfigured()){
    if(AI_EXTERNAL_CONSENTED) aiTryExternal(q, entry, aiQuickAskRefresh);
    else aiShowExternalConsent(()=>{ AI_EXTERNAL_CONSENTED = true; aiTryExternal(q, entry, aiQuickAskRefresh); });
  }
}
// Every question is answered from Local AI immediately (this never depends on a network call),
// so the app always has a real, data-verified answer on screen straight away. Only if External
// AI is selected AND fully configured does it then try to enrich that same entry with a richer
// natural-language phrasing — asking for one-time consent first, and silently keeping the Local
// answer (with a plain fallback notice) if the external call fails for any reason at all.
function aiAskProcess(q){
  const entry = {q, r: aiAsk(q)};
  entry.r.source = 'local';
  AI_CHAT.push(entry);
  ROUTE='aiask'; render();
  if(aiExternalConfigured()){
    // Once the user has consented earlier in this session, every later question should go
    // straight to External AI (still only ever enriching the Local answer already shown above) —
    // only the FIRST request of the session needs to pause for the one-time consent prompt.
    if(AI_EXTERNAL_CONSENTED) aiTryExternal(q, entry);
    else aiShowExternalConsent(()=>{ AI_EXTERNAL_CONSENTED = true; aiTryExternal(q, entry); });
  }
}
/* ---------------- External AI (strictly optional; Local AI above already answered every question) ---------------- */
// Deliberately excludes member names, mobile numbers, bank account numbers, addresses and any
// other identifying detail — only aggregate balances/counts/totals already computed by the
// app's own accounting engine are ever sent, and only when External AI is explicitly configured.
function aiMinimalContext(c){
  return {
    cash: c.cash, bank: c.bank, upi: c.upi,
    activeMemberCount: c.activeMemberCount, totalSavings: c.totalSavings,
    activeLoanCount: c.activeLoans.length, totalLoanOutstanding: c.totalLoanOutstanding,
    overdueLoanCount: c.overdue.length, overdueTotal: c.overdueTotal,
    cifOutstanding: c.cifOutstanding, trialBalanceDiff: c.tb.diff,
    dataQualityCritical: c.dqRed, dataQualityWarnings: c.dqAmber,
    gradingStatus: c.grading.gradePending ? 'Pending' : c.grading.grade
  };
}
function aiShowExternalConsent(onAccept){
  window.__aiConsentAccept = onAccept;
  openModal(`<button class="close" onclick="aiConsentRespond(false)">×</button><h3>${aiT('External AI — Consent Required','बाहरी एआई — सहमति आवश्यक')}</h3>
    <p>${aiT('External AI is optional. Selected SHG information may be sent to the chosen AI provider. Review and confirm before continuing.','बाहरी एआई वैकल्पिक है। चुनी गई एसएचजी जानकारी चयनित एआई प्रदाता को भेजी जा सकती है। जारी रखने से पहले समीक्षा करें और पुष्टि करें।')}</p>
    <p class="hint">${aiT('Only minimum, non-identifying figures (balances, counts, totals) are sent — never Aadhaar numbers, mobile numbers, bank account numbers, addresses or member names.','केवल न्यूनतम, गैर-पहचान वाले आँकड़े (शेष, गणना, कुल) भेजे जाते हैं — कभी भी आधार नंबर, मोबाइल नंबर, बैंक खाता नंबर, पते या सदस्य नाम नहीं।')}</p>
    <div class="row" style="margin-top:10px"><button class="btn" onclick="aiConsentRespond(true)">${aiT('I Understand, Continue','मैं समझता/समझती हूँ, जारी रखें')}</button><button class="btn secondary" onclick="aiConsentRespond(false)">${aiT('Cancel — Use Local AI','रद्द करें — लोकल एआई का उपयोग करें')}</button></div>`);
}
function aiConsentRespond(accepted){
  closeModal();
  const onAccept = window.__aiConsentAccept; window.__aiConsentAccept = null;
  if(accepted && onAccept) onAccept();
  else render();
}
// Generic REST hook: POSTs {prompt, context} with the configured API key as a Bearer token, and
// accepts a few common response shapes (a plain {answer}/{text} field, or an OpenAI-style
// choices[0] payload). Any failure — bad response, timeout, network error, malformed body —
// rejects, and the caller (aiTryExternal) always falls back to the Local answer already on
// screen; External AI can enrich a response but can never replace or block the Local one.
function callExternalAI(promptText, contextObj){
  const ctrl = (typeof AbortController!=='undefined') ? new AbortController() : null;
  const timeoutId = ctrl ? setTimeout(()=>ctrl.abort(), 15000) : null;
  return fetch(DB.settings.aiApiEndpoint, {
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+DB.settings.aiApiKey},
    body: JSON.stringify({prompt:promptText, context:contextObj}),
    signal: ctrl ? ctrl.signal : undefined
  }).then(res=>{
    if(timeoutId) clearTimeout(timeoutId);
    if(!res.ok) throw new Error('External AI provider returned HTTP '+res.status);
    return res.json();
  }).then(data=>{
    const text = data && (data.answer || data.text || (data.choices && data.choices[0] && (data.choices[0].message ? data.choices[0].message.content : data.choices[0].text)));
    if(!text) throw new Error('External AI provider returned an unexpected response.');
    return text;
  }).catch(e=>{
    if(timeoutId) clearTimeout(timeoutId);
    throw e;
  });
}
function aiTryExternal(q, entry, onDone){
  const done = onDone || render;
  const c = aiContext();
  callExternalAI(q, aiMinimalContext(c)).then(text=>{
    entry.r = Object.assign({}, entry.r, {answer:text, source:'external',
      confidence: aiT('AI interpretation — phrased by the configured External AI provider, using only the minimal aggregate figures above; the underlying figures still come only from this app\'s own accounting engine.','एआई व्याख्या — कॉन्फ़िगर किए गए बाहरी एआई प्रदाता द्वारा, केवल ऊपर दिए गए न्यूनतम समग्र आँकड़ों के आधार पर तैयार; मूल आँकड़े केवल इस ऐप के अपने लेखांकन इंजन से आते हैं।')});
    done();
  }).catch(e=>{
    entry.r = Object.assign({}, entry.r, {source:'local', note: aiT('External AI is unavailable. Continuing with Local AI.','बाहरी एआई उपलब्ध नहीं है। लोकल एआई से जारी है।')});
    done();
  });
}

/* ---------------- Voice Assistant (graceful fallback to text if unsupported) ---------------- */
function aiVoiceAvailable(){ return !!(typeof window!=='undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)); }
function aiSpeechSynthAvailable(){ return !!(typeof window!=='undefined' && window.speechSynthesis); }
function aiVoiceButtonsHTML(){
  if(!aiVoiceAvailable()) return '';
  return `<button type="button" class="btn secondary" title="${aiT('Speak your question','अपना प्रश्न बोलें')}" onclick="aiVoiceStart()">🎤</button>`;
}
function aiVoiceStart(){
  if(!aiVoiceAvailable()){ flash('info', aiT('Voice input is not supported in this browser. Please type your question instead.','इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। कृपया अपना प्रश्न टाइप करें।')); render(); return; }
  try{
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = speechLang();
    rec.onresult = function(ev){
      const text = ev.results[0][0].transcript;
      const inp = document.getElementById('aiAskInput');
      if(inp) inp.value = text;
      const r = aiAsk(text);
      AI_CHAT.push({q:text, r});
      render();
      if(aiSpeechSynthAvailable()) aiSpeak(r.answer);
    };
    rec.onerror = function(){ flash('error', aiT('Could not capture voice input. Please type your question instead.','वॉइस इनपुट प्राप्त नहीं हो सका। कृपया अपना प्रश्न टाइप करें।')); render(); };
    rec.start();
  }catch(e){ flash('error', aiT('Voice input is unavailable right now. Please type your question instead.','वॉइस इनपुट फिलहाल उपलब्ध नहीं है। कृपया अपना प्रश्न टाइप करें।')); render(); }
}
function aiSpeak(text){
  if(!aiSpeechSynthAvailable() || !text) return;
  try{ const mu = makeUtterance(text, curLang()); let u; if(mu) u = mu.u; else { u = new SpeechSynthesisUtterance(text); u.lang = speechLang(); } window.speechSynthesis.speak(u); }catch(e){}
}

/* ---------------- AI Data Quality Auditor (narrates the existing runDataQuality() findings) ---------------- */
function aiSeverityLabel(sev){ return sev==='red' ? aiT('Critical','गंभीर') : aiT('Medium','मध्यम'); }
function viewAIDataQuality(){
  const issues = runDataQuality();
  let html = `<div class="section-title"><h2>🔍 ${aiT('AI Data Quality Auditor','एआई डेटा गुणवत्ता ऑडिटर')}</h2></div>`;
  html += `<div class="msg info">${aiT('This narrates the same checks used by Data Quality Check (left menu) in Problem → Evidence → Why it matters → Suggested correction format. It never silently corrects anything — you make every fix yourself on the relevant screen.','यह डेटा गुणवत्ता जाँच (बाईं मेनू) में उपयोग की गई उन्हीं जाँचों को समस्या → प्रमाण → महत्व → सुझाया गया सुधार प्रारूप में बताता है। यह चुपचाप कभी कुछ ठीक नहीं करता — हर सुधार आप स्वयं संबंधित स्क्रीन पर करते हैं।')}</div>`;
  if(!issues.length){ html += `<div class="msg ok">${aiT('No issues found — this SHG\'s records currently pass every automated check.','कोई समस्या नहीं मिली — इस एसएचजी के रिकॉर्ड फिलहाल हर स्वचालित जाँच में सही पाए गए हैं।')}</div>`; return html; }
  const bySev = {red:issues.filter(i=>i.sev==='red'), amber:issues.filter(i=>i.sev==='amber')};
  html += aiCard(aiT('Summary','सारांश'), `${bySev.red.length} ${aiT('Critical','गंभीर')}, ${bySev.amber.length} ${aiT('Medium/attention item(s).','मध्यम/ध्यान देने योग्य मद(ें)।')}`);
  ['red','amber'].forEach(sev=>{
    if(!bySev[sev].length) return;
    html += `<div class="card"><h3>${aiSeverityLabel(sev)}</h3>`;
    bySev[sev].forEach(i=>{
      html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line)">
        <div><b>${aiT('Problem','समस्या')}:</b> ${esc(i.text)}</div>
        <div class="hint"><b>${aiT('Evidence','प्रमाण')}:</b> ${aiT('Detected by the app\'s Data Quality engine from your stored records as on','ऐप के डेटा गुणवत्ता इंजन द्वारा आपके संग्रहीत रिकॉर्ड से दिनांक')} ${fmtDate(todayStr())}।</div>
        <div class="hint"><b>${aiT('Why it matters','यह क्यों महत्वपूर्ण है')}:</b> ${sev==='red' ? aiT('This can make Trial Balance, Grading or LokOS export unreliable until corrected.','जब तक ठीक न किया जाए, यह तलपट, ग्रेडिंग या लोकओएस निर्यात को अविश्वसनीय बना सकता है।') : aiT('This can reduce record quality and grading, though it is not urgent.','यह रिकॉर्ड की गुणवत्ता और ग्रेडिंग को कम कर सकता है, हालाँकि यह तत्काल नहीं है।')}</div>
        <div class="hint"><b>${aiT('Suggested action','सुझाई गई कार्रवाई')}:</b> ${aiT('Open the relevant screen (Members, Loans, Transactions, Profile, or Trial Balance) and correct the underlying record — the AI cannot make this change for you.','संबंधित स्क्रीन (सदस्य, ऋण, लेनदेन, प्रोफ़ाइल, या तलपट) खोलें और मूल रिकॉर्ड ठीक करें — एआई यह बदलाव आपके लिए नहीं कर सकता।')}</div>
      </div>`;
    });
    html += `</div>`;
  });
  return html;
}

/* ---------------- AI Daily Review ---------------- */
function viewAIDailyReview(){
  const c = aiContext();
  let html = `<div class="section-title"><h2>📅 ${aiT('AI Daily Review','एआई दैनिक समीक्षा')}</h2></div>`;
  html += `<div class="msg info">${aiT('A snapshot of today\'s position from this app\'s own ledgers. The colours below are advisory only and never change the official SHG Grading.','ऐप की अपनी बहियों से आज की स्थिति का सारांश। नीचे दिए गए रंग केवल सलाहकार हैं और आधिकारिक एसएचजी ग्रेडिंग को कभी नहीं बदलते।')}</div>`;
  const overall = c.dqRed>0 ? 'red' : (c.overdue.length>0 || c.dqAmber>0 ? 'amber' : 'green');
  html += `<div class="msg ${overall==='green'?'ok':(overall==='amber'?'amber':'err')}"><b>${overall==='green'?aiT('Green — Normal','हरा — सामान्य'):overall==='amber'?aiT('Amber — Attention Required','पीला — ध्यान आवश्यक'):aiT('Red — Immediate Action','लाल — तत्काल कार्रवाई')}</b></div>`;
  html += aiCard(aiT('Accounting','लेखांकन'), `<div class="grid cols4">
    ${stat(aiT('Cash Position','नकद स्थिति'), rupee(c.cash))}${stat(aiT('Bank Position','बैंक स्थिति'), rupee(c.bank))}${stat(aiT('UPI Position','यूपीआई स्थिति'), rupee(c.upi))}
    ${stat(aiT('Trial Balance','तलपट'), c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch ','बेमेल ')+rupee(Math.abs(c.tb.diff)), c.tb.diff!==0)}
  </div>`);
  const recentTxns = DB.transactions.filter(t=>!t.reversed && !t.reversalOf).slice(-10).reverse();
  html += aiCard(aiT('Recent Activity (last 10 postings)','हाल की गतिविधि (अंतिम 10 प्रविष्टियाँ)'), recentTxns.length ? tbl([aiT('Date','दिनांक'),aiT('Type','प्रकार'),aiT('Amount','राशि')], recentTxns.map(t=>[fmtDate(t.date), t.type, rightCell(rupee(t.amount))])) : `<p class="hint">${aiT('No transactions recorded yet.','अभी तक कोई लेनदेन दर्ज नहीं हुआ।')}</p>`);
  html += aiCard(aiT('Loans','ऋण'), `<div class="grid cols4">
    ${stat(aiT('Active Loans','सक्रिय ऋण'), c.activeLoans.length)}${stat(aiT('Total Outstanding','कुल बकाया'), rupee(c.totalLoanOutstanding))}
    ${stat(aiT('Overdue Loans','बकाया ऋण'), c.overdue.length, c.overdue.length>0)}${stat(aiT('Overdue Amount','बकाया राशि'), rupee(c.overdueTotal), c.overdueTotal>0)}
  </div>`);
  html += aiCard(aiT('Data Quality','डेटा गुणवत्ता'), `<div class="grid cols4">${stat(aiT('Critical','गंभीर'), c.dqRed, c.dqRed>0)}${stat(aiT('Attention','ध्यान'), c.dqAmber, c.dqAmber>0)}</div>`);
  return html;
}

/* ---------------- AI Loan Recovery Assistant ---------------- */
function aiRecoverySuggestion(row){
  const s = [];
  if(row.arrears>0.5) s.push(aiT('Discuss repayment difficulty with the member — arrears of '+rupee(row.arrears)+' have built up.','सदस्य से चुकौती की कठिनाई पर चर्चा करें — '+rupee(row.arrears)+' का बकाया जमा हो गया है।'));
  else s.push(aiT('Follow up on this instalment before it becomes arrears.','यह किस्त बकाया बनने से पहले अनुवर्ती कार्रवाई करें।'));
  s.push(aiT('Verify the repayment record with the member at the next meeting.','अगली बैठक में सदस्य के साथ चुकौती रिकॉर्ड सत्यापित करें।'));
  s.push(aiT('Follow up through the Vitta Sakhi / bookkeeper if the member cannot attend.','यदि सदस्य उपस्थित नहीं हो सकते तो वित्त सखी/बहीखाता प्रबंधक के माध्यम से अनुवर्ती कार्रवाई करें।'));
  return s;
}
function viewAILoanRecovery(){
  const rows = aiOverdueLoanRows();
  let html = `<div class="section-title"><h2>💰 ${aiT('AI Loan Recovery Assistant','एआई ऋण वसूली सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Suggestions only — the AI never contacts members, changes loan terms, waives interest, or alters accounting records. Every figure below comes from the same memberDueInfos() function used in the Meeting module.','केवल सुझाव — एआई कभी सदस्यों से संपर्क नहीं करता, ऋण शर्तें नहीं बदलता, ब्याज माफ नहीं करता, या लेखांकन रिकॉर्ड नहीं बदलता। नीचे हर आँकड़ा उसी memberDueInfos() फ़ंक्शन से आता है जो मीटिंग मॉड्यूल में उपयोग होता है।')}</div>`;
  if(!rows.length){ html += `<div class="msg ok">${aiT('No member currently has an overdue loan instalment.','फिलहाल किसी भी सदस्य की ऋण किस्त बकाया नहीं है।')}</div>`; return html; }
  html += aiCard(aiT('Overdue Loans','बकाया ऋण')+' ('+rows.length+', '+aiT('totalling','कुल')+' '+rupee(rows.reduce((s,r)=>s+r.totalDue,0))+')',
    tbl([aiT('Loan ID','ऋण आईडी'),aiT('Member','सदस्य'),aiT('Purpose','उद्देश्य'),aiT('Principal O/S','मूलधन बकाया'),aiT('Principal Due','मूलधन देय'),aiT('Interest Due','ब्याज देय'),aiT('Arrears','बकाया'),aiT('Total Due','कुल देय')],
      rows.map(r=>[r.loan.id, esc(r.memberName), esc(r.loan.purpose||''), rightCell(rupee(r.outstanding)), rightCell(rupee(r.totalPrincipalDue)), rightCell(rupee(r.totalInterestDue)), rightCell(rupee(r.arrears)), rightCell('<b>'+rupee(r.totalDue)+'</b>')])));
  html += `<div class="card"><h3>${aiT('Suggested Follow-up','सुझाई गई अनुवर्ती कार्रवाई')}</h3>`;
  rows.forEach(r=>{
    html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line)"><b>${esc(r.memberName)} — ${aiT('Loan','ऋण')} ${r.loan.id}</b> (${rupee(r.totalDue)} ${aiT('due','देय')})
      <ul style="margin:4px 0 0 18px;font-size:13.5px">${aiRecoverySuggestion(r).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`;
  });
  html += `</div>`;
  return html;
}

/* ---------------- AI Month-End Accountant ---------------- */
function viewAIMonthEnd(){
  const ym = monthKey(todayStr());
  const checklist = monthClosingChecklist(ym);
  const criticalFails = checklist.filter(x=>!x.ok && !x.warnOnly);
  const status = criticalFails.length>0 ? aiT('Not Ready','तैयार नहीं') : (checklist.some(x=>!x.ok) ? aiT('Attention Required','ध्यान आवश्यक') : aiT('Ready','तैयार'));
  let html = `<div class="section-title"><h2>🔒 ${aiT('AI Month-End Accountant','एआई माह-अंत लेखाकार')}</h2></div>`;
  html += `<div class="msg info">${aiT('This reviews the same checklist used by Month-End Closing (left menu) for','यह माह-अंत समापन (बाईं मेनू) में उपयोग की गई उसी जाँच-सूची की समीक्षा करता है, माह')} ${ym}। ${aiT('The AI never closes the month itself — use Month-End Closing to actually close it.','एआई कभी स्वयं माह बंद नहीं करता — वास्तव में माह बंद करने के लिए माह-अंत समापन का उपयोग करें।')}</div>`;
  html += `<div class="msg ${status===aiT('Ready','तैयार')?'ok':(status===aiT('Attention Required','ध्यान आवश्यक')?'amber':'err')}"><b>${aiT('MONTH-END STATUS','माह-अंत स्थिति')} — ${status}</b></div>`;
  html += aiCard(aiT('Checklist','जाँच-सूची'), tbl([aiT('Item','मद'),aiT('Status','स्थिति'),aiT('Detail','विवरण')], checklist.map(x=>[x.label, x.ok?badge(aiT('OK','ठीक'),'green'):badge(x.warnOnly?aiT('Note','टिप्पणी'):aiT('Issue','समस्या'), x.warnOnly?'amber':'red'), esc(x.detail)])));
  if(criticalFails.length) html += `<div class="msg amber">${aiT(criticalFails.length+' unresolved critical item(s) must be corrected (or an authorised override recorded) before closing.', criticalFails.length+' अनसुलझी गंभीर मद(ों) को बंद करने से पहले ठीक करना होगा (या अधिकृत ओवरराइड दर्ज करना होगा)।')}</div>`;
  html += `<div class="row"><button class="btn secondary" onclick="go('closing')">${aiT('Open Month-End Closing','माह-अंत समापन खोलें')}</button></div>`;
  return html;
}

/* ---------------- AI Grading Assistant ---------------- */
function viewAIGrading(){
  const ym = monthKey(todayStr());
  const g = computeGrading(ym);
  const prevYm = (()=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-2,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); })();
  const prev = DB.grading.history[prevYm];
  let html = `<div class="section-title"><h2>★ ${aiT('AI Grading Assistant','एआई ग्रेडिंग सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('This explains the score already calculated by the app\'s own configurable Local Grading Framework (Settings → Grading Framework Version:','यह ऐप के अपने कॉन्फ़िगर करने योग्य स्थानीय ग्रेडिंग ढाँचे (सेटिंग्स → ग्रेडिंग ढाँचा संस्करण:')} ${esc(DB.grading.ruleVersion)})। ${aiT('It never changes the score or grade — see SHG Grading (left menu) for the official NABARD-format assessment.','यह कभी स्कोर या ग्रेड नहीं बदलता — आधिकारिक नाबार्ड-प्रारूप आकलन के लिए एसएचजी ग्रेडिंग (बाईं मेनू) देखें।')}</div>`;
  html += `<div class="msg ${g.gradePending?'err':'ok'}"><b>${g.gradePending ? aiT('Grade Pending — data correction required','ग्रेड लंबित — डेटा सुधार आवश्यक') : (aiT('Current Grade: ','वर्तमान ग्रेड: ')+g.grade+' ('+g.overall.toFixed(1)+'%)')}</b></div>`;
  html += aiCard(aiT('Indicator-wise Breakdown','संकेतक-वार विवरण'), tbl([aiT('Indicator','संकेतक'),aiT('Value','मूल्य'),aiT('Status','स्थिति')], g.indicators.map(i=>[i.label, i.value.toFixed(1)+'%', i.value>=80?badge(aiT('Green','हरा'),'green'):i.value>=50?badge(aiT('Amber','पीला'),'amber'):badge(aiT('Red','लाल'),'red')])));
  const weak = g.indicators.filter(i=>i.value<80).sort((a,b)=>a.value-b.value);
  if(weak.length){
    html += aiCard(aiT('Reasons for Deductions / Suggested Corrective Action','कटौती के कारण / सुझाई गई सुधारात्मक कार्रवाई'), weak.map(i=>{
      const actions = {
        'Meeting Regularity': aiT('Hold meetings as per the scheduled frequency and record every meeting in the app.','निर्धारित आवृत्ति के अनुसार बैठकें करें और ऐप में हर बैठक दर्ज करें।'),
        'Attendance': aiT('Encourage fuller attendance; record attendance for every member at every meeting.','अधिक उपस्थिति को प्रोत्साहित करें; हर बैठक में हर सदस्य की उपस्थिति दर्ज करें।'),
        'Savings Regularity': aiT('Follow up with members who have not made their regular savings this month.','उन सदस्यों से संपर्क करें जिन्होंने इस माह नियमित बचत नहीं की है।'),
        'Loan Recovery': aiT('Review overdue member loans — see the Loan Recovery Assistant.','बकाया सदस्य ऋणों की समीक्षा करें — ऋण वसूली सहायक देखें।')
      };
      return `<div style="margin-bottom:6px"><b>${esc(i.label)}</b> — ${i.value.toFixed(1)}%: ${esc(actions[i.label]||aiT('Review the underlying records for this indicator.','इस संकेतक के मूल रिकॉर्ड की समीक्षा करें।'))}</div>`;
    }).join(''));
  }
  if(prev){
    const change = g.overall - prev.overall;
    html += aiCard(aiT('Comparison with Previous Month (','पिछले माह से तुलना (')+prevYm+')', aiT('Previous: ','पिछला: ')+(prev.gradePending?aiT('Pending','लंबित'):prev.grade)+' ('+prev.overall.toFixed(1)+'%) → '+aiT('Current: ','वर्तमान: ')+(g.gradePending?aiT('Pending','लंबित'):g.grade)+' ('+g.overall.toFixed(1)+'%) — '+(change>0?aiT('improved by ','सुधार हुआ ')+change.toFixed(1)+aiT(' points','अंक'):change<0?aiT('declined by ','गिरावट आई ')+Math.abs(change).toFixed(1)+aiT(' points','अंक'):aiT('unchanged','अपरिवर्तित'))+'।');
  } else {
    html += `<div class="msg info">${aiT('No saved grade snapshot found for '+prevYm+' to compare against (a snapshot is saved when that month is closed).', prevYm+' के लिए तुलना हेतु कोई सहेजा गया ग्रेड स्नैपशॉट नहीं मिला (स्नैपशॉट तब सहेजा जाता है जब वह माह बंद किया जाता है)।')}</div>`;
  }
  html += `<div class="row"><button class="btn secondary" onclick="go('grading')">${aiT('Open SHG Grading','एसएचजी ग्रेडिंग खोलें')}</button></div>`;
  return html;
}

/* ---------------- AI SHG Business Adviser (uses only data actually tracked by this app) ---------------- */
function viewAIBusiness(){
  const c = aiContext();
  let html = `<div class="section-title"><h2>📈 ${aiT('AI SHG Business Adviser','एआई एसएचजी व्यवसाय सलाहकार')}</h2></div>`;
  html += `<div class="msg info">${aiT('Observations are calculated only from data this app actually tracks (savings, loans, cash flow, corpus). This app does not track member-level enterprise sales, purchases, stock or debtors, so those figures are shown as "Data not available" rather than estimated.','अवलोकन केवल उस डेटा से गणना किए जाते हैं जो यह ऐप वास्तव में ट्रैक करता है (बचत, ऋण, नकदी प्रवाह, कॉर्पस)। यह ऐप सदस्य-स्तरीय उद्यम बिक्री, खरीद, स्टॉक या देनदार ट्रैक नहीं करता, इसलिए उन आँकड़ों को अनुमानित करने के बजाय "डेटा उपलब्ध नहीं" दिखाया जाता है।')}</div>`;
  const loanToCorpus = c.corpus.total>0 ? (c.totalLoanOutstanding/c.corpus.total*100) : null;
  const savingsToLoan = c.totalLoanOutstanding>0 ? (c.totalSavings/c.totalLoanOutstanding*100) : null;
  html += aiCard(aiT('Observations','अवलोकन'), `
    <div style="margin-bottom:8px"><b>${aiT('Loan burden vs. own funds:','अपनी निधि की तुलना में ऋण भार:')}</b> ${loanToCorpus===null?aiT('Data not available (Corpus is zero).','डेटा उपलब्ध नहीं (कॉर्पस शून्य है)।'):aiT(`Loans outstanding are ${loanToCorpus.toFixed(0)}% of Total Corpus (${rupee(c.totalLoanOutstanding)} of ${rupee(c.corpus.total)}).`, `बकाया ऋण कुल कॉर्पस का ${loanToCorpus.toFixed(0)}% है (${rupee(c.corpus.total)} में से ${rupee(c.totalLoanOutstanding)})।`)}
    ${loanToCorpus!==null && loanToCorpus>150 ? '<br><i>'+aiT('Possible implication:','संभावित प्रभाव:')+'</i> '+aiT('The SHG has lent out considerably more than its own funds, relying heavily on CIF/bank borrowings.','एसएचजी ने अपनी निधि से काफी अधिक ऋण दिया है, जो सीआईएफ/बैंक उधार पर बहुत अधिक निर्भर है।')+'<br><i>'+aiT('Suggested action:','सुझाई गई कार्रवाई:')+'</i> '+aiT('Review the repayment pace on outstanding loans and future borrowing plans.','बकाया ऋणों की चुकौती गति और भविष्य की उधार योजनाओं की समीक्षा करें।') : ''}</div>
    <div style="margin-bottom:8px"><b>${aiT('Savings coverage of loans:','ऋणों की बचत कवरेज:')}</b> ${savingsToLoan===null?aiT('No loans currently outstanding.','फिलहाल कोई ऋण बकाया नहीं है।'):aiT(`Member savings cover ${savingsToLoan.toFixed(0)}% of the loan book.`, `सदस्य बचत ऋण पुस्तिका का ${savingsToLoan.toFixed(0)}% कवर करती है।`)}</div>
    <div style="margin-bottom:8px"><b>${aiT('Cash flow (this financial year):','नकदी प्रवाह (इस वित्तीय वर्ष):')}</b> ${aiT('Income','आय')} ${rupee(c.ie.income)}, ${aiT('Expenditure','व्यय')} ${rupee(c.ie.expenditure)}, ${aiT('Surplus/(Deficit)','अधिशेष/(घाटा)')} ${rupee(c.ie.surplus)}।
    ${c.ie.surplus<0?'<br><i>'+aiT('Possible implication:','संभावित प्रभाव:')+'</i> '+aiT('Expenditure has exceeded income this year.','इस वर्ष व्यय आय से अधिक हो गया है।')+'<br><i>'+aiT('Suggested action:','सुझाई गई कार्रवाई:')+'</i> '+aiT('Review meeting/administrative expenses against income sources (interest, fines).','आय स्रोतों (ब्याज, जुर्माना) की तुलना में बैठक/प्रशासनिक व्यय की समीक्षा करें।'):''}</div>
    <div><b>${aiT('Sales / Purchases / Stock / Debtors / Creditors:','बिक्री / खरीद / स्टॉक / देनदार / लेनदार:')}</b> ${aiT('Data not available — this app does not currently track member enterprise-level business transactions.','डेटा उपलब्ध नहीं — यह ऐप फिलहाल सदस्य उद्यम-स्तरीय व्यावसायिक लेनदेन ट्रैक नहीं करता।')}</div>
  `);
  html += `<div class="msg info" style="margin-top:4px">${aiT('These are calculated observations, not financial advice. Please confirm with SHG office-bearers before acting.','ये गणना किए गए अवलोकन हैं, वित्तीय सलाह नहीं। कार्रवाई करने से पहले कृपया एसएचजी पदाधिकारियों से पुष्टि करें।')}</div>`;
  return html;
}

/* ---------------- AI Report Writer ---------------- */
const AI_REPORT_TYPES = [
  {id:'summary', en:'SHG Financial Summary', hi:'एसएचजी वित्तीय सारांश'},
  {id:'loanoutstanding', en:'Loan Outstanding Report', hi:'ऋण बकाया रिपोर्ट'},
  {id:'loanrecovery', en:'Loan Recovery Report', hi:'ऋण वसूली रिपोर्ट'},
  {id:'dataquality', en:'Data Quality Report', hi:'डेटा गुणवत्ता रिपोर्ट'},
  {id:'monthend', en:'Month-End Report', hi:'माह-अंत रिपोर्ट'},
  {id:'bankmanager', en:'Bank Manager Briefing', hi:'बैंक मैनेजर ब्रीफिंग'}
];
function aiGenerateReport(type){
  const c = aiContext();
  const rt = AI_REPORT_TYPES.find(t=>t.id===type) || {en:type, hi:type};
  const lines = [(c.shgName)+' — '+aiT(rt.en,rt.hi), aiT('Generated on ','जनरेट किया गया: ')+fmtDate(todayStr()), ''];
  if(type==='summary'){
    lines.push(aiT('Active Members: ','सक्रिय सदस्य: ')+c.activeMemberCount, aiT('Total Savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding),
      aiT('Cash: ','नकद: ')+rupee(c.cash), aiT('Bank: ','बैंक: ')+rupee(c.bank), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding), aiT('Total Corpus: ','कुल कॉर्पस: ')+rupee(c.corpus.total),
      aiT('Trial Balance: ','तलपट: ')+(c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch ','बेमेल ')+rupee(Math.abs(c.tb.diff))));
  } else if(type==='loanoutstanding'){
    c.activeLoans.forEach(l=>lines.push(l.id+' — '+(DB.members.find(m=>m.id===l.memberId)||{}).name+': '+rupee(loanOutstanding(l.id).principal)+' '+aiT('outstanding','बकाया')));
    lines.push('', aiT('Total: ','कुल: ')+rupee(c.totalLoanOutstanding));
  } else if(type==='loanrecovery'){
    if(!c.overdue.length) lines.push(aiT('No overdue loans.','कोई बकाया ऋण नहीं।'));
    c.overdue.forEach(r=>lines.push(r.memberName+' — '+aiT('Loan','ऋण')+' '+r.loan.id+': '+rupee(r.totalDue)+' '+aiT('due (Arrears ','देय (बकाया ')+rupee(r.arrears)+')'));
  } else if(type==='dataquality'){
    if(!c.dq.length) lines.push(aiT('No data-quality issues found.','कोई डेटा-गुणवत्ता समस्या नहीं मिली।'));
    c.dq.forEach(i=>lines.push('['+i.sev.toUpperCase()+'] '+i.text));
  } else if(type==='monthend'){
    monthClosingChecklist(c.ym).forEach(x=>lines.push((x.ok?'[OK] ':'[ISSUE] ')+x.label+' — '+x.detail));
  } else if(type==='bankmanager'){
    lines.push(aiT('Members: ','सदस्य: ')+c.activeMemberCount, aiT('Total Savings: ','कुल बचत: ')+rupee(c.totalSavings), aiT('Loan Outstanding: ','ऋण बकाया: ')+rupee(c.totalLoanOutstanding),
      aiT('Cash: ','नकद: ')+rupee(c.cash), aiT('Bank: ','बैंक: ')+rupee(c.bank), aiT('CIF Outstanding: ','सीआईएफ बकाया: ')+rupee(c.cifOutstanding),
      aiT('Trial Balance: ','तलपट: ')+(c.tb.diff===0?aiT('Matched','मेल खाया'):aiT('Mismatch','बेमेल')), aiT('Grading (this month): ','ग्रेडिंग (इस माह): ')+(c.grading.gradePending?aiT('Pending','लंबित'):c.grading.grade));
  }
  return lines.join('\n');
}
function viewAIReports(){
  const u = (window.__aiReportUI = window.__aiReportUI || {type:'summary'});
  let html = `<div class="section-title"><h2>📝 ${aiT('AI Report Writer','एआई रिपोर्ट लेखक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Reports are assembled only from this app\'s own stored data. Preview, then print or copy.','रिपोर्ट केवल इस ऐप के अपने संग्रहीत डेटा से तैयार की जाती हैं। पूर्वावलोकन करें, फिर प्रिंट या कॉपी करें।')}</div>`;
  html += `<div class="card"><div class="field"><label>${aiT('Report','रिपोर्ट')}</label><select onchange="window.__aiReportUI.type=this.value; render()">${AI_REPORT_TYPES.map(t=>`<option value="${t.id}" ${u.type===t.id?'selected':''}>${esc(aiT(t.en,t.hi))}</option>`).join('')}</select></div></div>`;
  const text = aiGenerateReport(u.type);
  window.__aiReportText = text;
  html += `<div class="card"><h3>${aiT('Preview','पूर्वावलोकन')}</h3><pre style="white-space:pre-wrap;font-family:inherit;font-size:13.5px">${esc(text)}</pre>
    <div class="row"><button class="btn secondary" onclick="window.print()">${aiT('Print','प्रिंट')}</button><button class="btn secondary" onclick="aiShareReport()">${aiT('Share','साझा करें')}</button></div></div>`;
  return html;
}
function aiShareReport(){ shareText((DB.profile.name||'SHG')+' — '+aiT('AI Report','एआई रिपोर्ट'), window.__aiReportText||''); }

/* ---------------- AI Training Assistant ---------------- */
const AI_TRAINING_KB = [
  {kw:['gross profit','सकल लाभ'], en:'Gross Profit = Sales − Cost of Goods Sold. It shows what a business earns from its core trading activity before overheads. Example: an SHG member sells ₹10,000 of goods that cost her ₹7,000 to buy/make — her Gross Profit is ₹3,000.',
    hi:'सकल लाभ = बिक्री − बेचे गए माल की लागत। यह दिखाता है कि व्यवसाय अपनी मुख्य व्यापारिक गतिविधि से ओवरहेड्स से पहले क्या कमाता है। उदाहरण: एक एसएचजी सदस्य ₹10,000 का माल बेचती है जिसे खरीदने/बनाने में उसे ₹7,000 खर्च हुए — उसका सकल लाभ ₹3,000 है।'},
  {kw:['loan outstanding','ऋण बकाया'], en:'Loan Outstanding is the principal amount a member still owes on a loan, after subtracting all principal she has repaid so far. Example: she borrowed ₹10,000 and has repaid ₹4,000 principal — her Loan Outstanding is ₹6,000.',
    hi:'ऋण बकाया वह मूलधन राशि है जो एक सदस्य पर अभी भी बकाया है, अब तक चुकाए गए सभी मूलधन को घटाने के बाद। उदाहरण: उसने ₹10,000 उधार लिया और ₹4,000 मूलधन चुकाया — उसका ऋण बकाया ₹6,000 है।'},
  {kw:['debtor holding period','debtor','देनदार'], en:'Debtor Holding Period shows, on average, how many days it takes to collect cash from credit sales. A longer period means more of the business\'s money is tied up in unpaid customer bills.',
    hi:'देनदार धारण अवधि दिखाती है कि उधार बिक्री से नकद वसूलने में औसतन कितने दिन लगते हैं। लंबी अवधि का मतलब है कि व्यवसाय का अधिक पैसा अवैतनिक ग्राहक बिलों में फँसा है।'},
  {kw:['trial balance','तलपट'], en:'A Trial Balance lists every account\'s Debit and Credit balance. Because every transaction is recorded as an equal Debit and Credit (double-entry), Total Debit must always equal Total Credit — if it doesn\'t, something was recorded incorrectly.',
    hi:'तलपट (Trial Balance) हर खाते का डेबिट और क्रेडिट शेष सूचीबद्ध करता है। चूँकि हर लेनदेन बराबर डेबिट और क्रेडिट (दोहरी-प्रविष्टि) के रूप में दर्ज होता है, कुल डेबिट हमेशा कुल क्रेडिट के बराबर होना चाहिए — यदि नहीं, तो कुछ गलत दर्ज हुआ है।'},
  {kw:['cash flow','नकदी प्रवाह'], en:'Cash Flow is the movement of actual cash in and out of the SHG — savings collected, loans disbursed, repayments received, expenses paid. It is different from profit, since profit can include amounts not yet received or paid in cash.',
    hi:'नकदी प्रवाह एसएचजी में और बाहर वास्तविक नकद की गति है — एकत्रित बचत, वितरित ऋण, प्राप्त चुकौती, भुगतान किए गए व्यय। यह लाभ से अलग है, क्योंकि लाभ में वे राशियाँ भी शामिल हो सकती हैं जो अभी नकद में प्राप्त या भुगतान नहीं हुई हैं।'},
  {kw:['shg example','give an shg example','उदाहरण'], en:'Example: An SHG collects ₹100 savings from 10 members (₹1,000), lends ₹5,000 to one member for a shop, and that member repays ₹500 principal + ₹50 interest at the next meeting — the ₹50 interest becomes SHG income.',
    hi:'उदाहरण: एक एसएचजी 10 सदस्यों से ₹100 बचत एकत्र करता है (₹1,000), एक सदस्य को दुकान के लिए ₹5,000 उधार देता है, और वह सदस्य अगली बैठक में ₹500 मूलधन + ₹50 ब्याज चुकाता है — ₹50 ब्याज एसएचजी की आय बन जाता है।'},
  {kw:['quiz','10 quiz','practical exercise','प्रश्नोत्तरी'], en:'Try this: 1) What is the double-entry rule? 2) What increases Cash but not Bank? 3) What is Loan Outstanding? 4) Why must Trial Balance balance? 5) What is Corpus? — check your answers against the Help & Training section.',
    hi:'यह आज़माएँ: 1) दोहरी-प्रविष्टि नियम क्या है? 2) क्या नकद बढ़ाता है पर बैंक नहीं? 3) ऋण बकाया क्या है? 4) तलपट का संतुलित होना क्यों ज़रूरी है? 5) कॉर्पस क्या है? — अपने उत्तर सहायता व प्रशिक्षण अनुभाग से जाँचें।'}
];
function aiTrainingAsk(q){
  const ql = (q||'').toLowerCase();
  const hit = AI_TRAINING_KB.find(e=>e.kw.some(k=>ql.includes(k)));
  return hit ? aiT(hit.en, hit.hi) : null;
}
function viewAITraining(){
  let html = `<div class="section-title"><h2>🎓 ${aiT('AI Training Assistant','एआई प्रशिक्षण सहायक')}</h2></div>`;
  html += `<div class="msg info">${aiT('Simple explanations and practical SHG examples for members, Vitta Sakhis, bank managers and officials — offline, rule-based.','सदस्यों, वित्त सखियों, बैंक मैनेजरों और अधिकारियों के लिए सरल स्पष्टीकरण और व्यावहारिक एसएचजी उदाहरण — ऑफ़लाइन, नियम-आधारित।')}</div>`;
  html += `<div class="card"><form onsubmit="return aiTrainingSubmit(event)">
    <div class="field"><label>${aiT('Ask a training question','एक प्रशिक्षण प्रश्न पूछें')}</label><input name="q" id="aiTrainingInput" placeholder="${aiT('e.g. Explain gross profit simply.','जैसे: सकल लाभ सरल भाषा में समझाएँ।')}" autocomplete="off"></div>
    <button class="btn" type="submit">${aiT('Ask','पूछें')}</button>
  </form></div>`;
  if(window.__aiTrainingChat && window.__aiTrainingChat.length){
    html += `<div class="card"><h3>${aiT('Conversation','बातचीत')}</h3>`;
    window.__aiTrainingChat.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:12px"><div style="font-weight:600;color:var(--navy-2);font-size:13px">${aiT('You asked','आपने पूछा')}</div><div style="font-size:13.5px;margin-bottom:6px">${esc(c.q)}</div>
        <div style="font-weight:600;color:var(--muted);font-size:12px">${aiT('Training Assistant','प्रशिक्षण सहायक')}</div><div style="font-size:13.5px">${esc(c.a)}</div></div>`;
    });
    html += `</div>`;
  }
  const quick = [
    ['Explain gross profit simply.','सकल लाभ सरल भाषा में समझाएँ।'],
    ['Explain loan outstanding.','ऋण बकाया समझाएँ।'],
    ['Explain Trial Balance.','तलपट समझाएँ।'],
    ['Explain cash flow.','नकदी प्रवाह समझाएँ।'],
    ['Give an SHG example.','एक एसएचजी उदाहरण दें।'],
    ['Create 10 quiz questions.','10 प्रश्नोत्तरी प्रश्न बनाएँ।']
  ];
  html += aiCard(aiT('Try asking…','यह पूछ कर देखें…'), `<div class="row" style="flex-wrap:wrap">${quick.map(([en,hi])=>`<button type="button" class="btn small secondary" style="margin:3px" onclick="aiTrainingQuick('${esc(en).replace(/'/g,"\\'")}')">${esc(aiT(en,hi))}</button>`).join('')}</div>`);
  return html;
}
function aiTrainingSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('aiTrainingInput');
  const q = inp.value; if(!q.trim()) return false;
  const a = aiTrainingAsk(q) || aiT('I don\'t have a ready answer for that yet. Try one of the suggested questions below, or rephrase using a simple accounting term.','इसका मेरे पास अभी तैयार उत्तर नहीं है। नीचे दिए गए सुझाए गए प्रश्नों में से कोई आज़माएँ, या किसी सरल लेखांकन शब्द का उपयोग करके फिर से पूछें।');
  window.__aiTrainingChat = window.__aiTrainingChat || [];
  window.__aiTrainingChat.push({q,a});
  ROUTE='aitraining'; render();
  return false;
}
function aiTrainingQuick(q){
  const a = aiTrainingAsk(q) || aiT('I don\'t have a ready answer for that yet.','इसका मेरे पास अभी तैयार उत्तर नहीं है।');
  window.__aiTrainingChat = window.__aiTrainingChat || [];
  window.__aiTrainingChat.push({q,a});
  render();
}

/* ============================================================ HELP ASSISTANT (offline, rule-based — not a live/connected AI) */
const HELP_KB = [
  {kw:['loan health','traffic light','who is late','red green','late loan','passbook','whatsapp','voice entry','speak meeting','bank package','bank ready','photo proof','photo of passbook','logo','reminder','practice mode','practice','compare groups','year in review','smart tools'], a:'Smart Tools (left menu): Loan Health shows every running loan as green / amber / red from your own books (this app\'s simple guide, not an official rule). WhatsApp Passbook makes each member a picture of her savings, loan and last entries to send on WhatsApp. Speak the Meeting lets you say names and amounts, check them, then post. Bank-Ready Package is one printable page for the branch. Photo Proof & Logo keeps passbook / register photos and a logo for printed statements. Compare Groups loads many backups side by side for VO / CLF staff. Year in Review summarises the financial year. Practice mode (Dashboard) lets a new treasurer try everything on sample data without saving. Reminders show on the Dashboard whenever the app is opened.'},
  {kw:['early warning','health score','group health','readiness','bank loan readiness','evidence register','digital evidence','financial passport','passport','notification','literacy','academy','quiz','smartsakhi'], a:'SmartSakhi menu: Health & Early Warnings shows an app-calculated 0-100 group health score (formula shown) and warnings for late meetings, falling savings, overdue loans, weak recovery, negative cash, bookkeeping gaps and loan concentration. Bank Loan Readiness is a checklist score you can configure; it is not an official bank score and promises nothing. Evidence Register stores photos or PDFs (up to 1.2 MB) linked to a transaction, loan, member or meeting with reference, user and date. Member Financial Passport is printed only after the member agrees. Notifications show reminders when the app is opened. Financial Literacy Academy has 8 short lessons with quizzes in English, Hindi and Punjabi.'},
  {kw:['daily entries','daily entry','excel entries','upload entries','post date wise','date wise','datewise','savings sheet','upload savings','upload repayment','upload expenses','transaction upload','sheet for entries'], a:'Daily Entries Upload (left menu → System) lets you enter a whole period\'s savings, withdrawals, loans given, repayments (principal and interest), fines, expenses, bank deposits, bank interest, donations, CIF received / CIF repayments and Revolving Fund received from ONE Excel sheet. Download the sheet, fill one row per entry (date like 05-10-2026, entry type, member name exactly as in the Members list, amount, Cash/Bank), save it as CSV and choose it. The app first CHECKS every row and lists each problem with its row number — nothing is saved until all rows are correct and you press Post. Then it posts date by date through the normal accounting engine (cash-in before cash-out each day, a withdrawal can never exceed the member\'s balance, a repayment can never exceed the loan balance, cash can never go negative) and can create a meeting record for each date. Cash Book, Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements build themselves. The same file cannot be posted twice by mistake. Members must already be in the app; opening balances and old loans go through Bulk Data Import. Bank loans to the SHG (TL/CC) are entered on their own screen.'},
  {kw:['entry not saved','not saved','entry rejected','fix button','difference guard','integrity','reason and fix','pop-up','popup'], a:'After every entry the app checks that the books still agree: the Trial Balance, the total of all member savings / member loans / CIF against the sum of the individual accounts, and that every entry is linked to its member, loan or CIF. If a NEW entry would create a difference it is NOT saved — nothing changes in your books — and a pop-up shows the reason in plain words. If a difference is already in your data (for example after a restore or import) a pop-up shows the reason with a Fix button, such as \'Fix: reverse entry V-00787\'. The Fix is an audit-trailed reversal, never a deletion, and the books are re-checked straight after. A bank statement balance that does not match the books shows a Fix button that opens Bank Reconciliation. Authorised excess repayments (with a reason) are still allowed and shown only as a warning.'},
  {kw:['video','tutorial','how to use','how to fill','hint','suggestion','punjabi','hindi language','language','what to fill','वीडियो','ਵੀਡੀਓ'], a:'Video Tutorials (left menu, or the card at the top of the Dashboard) has 9+ lessons in English, Hindi and Punjabi. Press \'Play video guide\' for an animated, narrated walkthrough with its own language buttons — it works offline. Your own recorded videos (YouTube, Google Drive or .mp4 links) can be added per lesson and language. Under every form field a grey tip shows what to fill with an example, and an orange warning appears at once if the value looks wrong (mobile not 10 digits, IFSC wrong, very large amount, interest rate above 36%, future date). Use the EN / हिं / ਪੰ buttons at the top to change the whole app\'s language. Hindi and Punjabi narration needs a Hindi/Punjabi voice installed on the phone; otherwise the written steps are shown.'},
  {kw:['upload','import','existing data','existing shg','already running','migrate','migration','excel','csv','template','bulk','opening savings','existing loan','old data','old records'], a:migrationHelpTextEN()},
  {kw:['savings','saving','collect savings','record savings'], a:'Go to Meetings → Conduct New Meeting and enter each member\'s savings amount, or use Savings → "Record a Standalone Savings / Withdrawal Entry" for a one-off entry. The app posts Debit Cash/Bank, Credit Member Savings automatically.'},
  {kw:['loan','disburse','disbursement','new loan','issue loan'], a:'Record a new loan from Loans → "+ New Loan", or directly inside a Meeting under "New Loan Disbursed at this Meeting". You set the principal, interest rate and number of instalments — nothing is hard-coded.'},
  {kw:['repay','repayment','instalment','installment','emi'], a:'Repayments are entered per member during a Meeting (Repay Principal / Repay Interest columns), or you can post a Journal Voucher under Transactions if it happens outside a meeting. The app automatically reduces the loan\'s outstanding principal and credits Interest Income for the interest portion.'},
  {kw:['cif','community investment fund'], a:'Go to CIF → "+ Record CIF Received". Enter the source, amount, rate and repayment period. This posts Debit Bank/Cash, Credit CIF (a liability, since it is repayable).'},
  {kw:['trial balance','tb','not matching','not balanced','mismatch'], a:'A Trial Balance mismatch should not normally happen, since every voucher enforces equal debit and credit. If you see one, check Data Quality Check for the exact issue, and check whether a backup was restored partway or a browser tab was closed mid-entry.'},
  {kw:['balance sheet','bs'], a:'The Balance Sheet is generated automatically under Financial Statements from your Cash, Bank, Loan and Savings ledgers — you never fill it in manually. If assets and liabilities don\'t match, open Data Quality Check.'},
  {kw:['backup','restore','lost data','device change','new phone'], a:'Go to Backup & Restore → "Download Backup (.json)" regularly, and keep the file somewhere safe (email to yourself, cloud drive, Working Copy). To move to a new device, open this same HTML file there and use "Restore from File" with that backup.'},
  {kw:['demo','test data','remove demo','clear demo'], a:'"Load Sample Demo Data" generates ~18 months of randomised, clearly-tagged demo data. Use "Clear Demo Data" (Dashboard, Backup & Restore, or Health Check) at any time — clearing it never affects real entries. This is separate from "Complete Sample Data" (ask about "complete sample data" for that one).'},
  {kw:['complete sample data'], a:'Complete Sample Data (Backup & Restore) is a deterministic, fully-filled 15-member dataset spanning 1-Apr-2025 to today, useful for training/demonstration since every menu has real entries. Download it as a JSON file; to bring it into another copy of the app, use "Import / Upload Additional Data (Merge)" and pick that file — do NOT use "Restore from Backup" with this file, since that function expects a full backup, not a sample-data file.'},
  {kw:['grading','grade','shg grade'], a:'SHG Grading (left menu) auto-calculates a monthly grade from your existing records — meetings, attendance, savings, loan recovery and bookkeeping quality — using a configurable/local framework (reconfigure its weights in Settings to match your SRLM\'s exact formula). The same screen also reproduces the Official NABARD Grading (Format 1 Fresh Linkage / Format 2 Repeat Linkage) exactly, with its own Period From/To picker and a "Basis"/"How this was calculated" note on every figure.'},
  {kw:['panchsutra','five pillar','five pillars'], a:'The Panchsutra chart (Dashboard) scores the five DAY-NRLM pillars — Regular Meetings, Regular Savings, Regular Inter-loaning, Timely Repayment, Updated Books of Accounts — always as a rolling AVERAGE of the last 6 months, so it never shows a false 0% right after a new month begins. For one specific month instead, go to SHG Grading and use the "Panchsutra — Specific Month" dropdown.'},
  {kw:['register','registers','print register','share register'], a:'Registers (Printable) in the left menu auto-prepares all 15 standard DAY-NRLM SHG Books/Registers (Members, Minutes, Savings, Internal Loan, Loan Repayment, Cash Book, Bank Book, General Ledger, Member-wise Ledger, Stock/Asset, Receipts & Payments, Income & Expenditure, Trial Balance, Balance Sheet, Loan/CIF) plus Meeting, Attendance, Interest and Pass Book registers. Each one has View (print preview), Share (sends ready WhatsApp/Email text) and Print buttons.'},
  {kw:['negative cash','cash negative','cash below zero'], a:'The app will not let any entry post if it would take Cash in Hand below zero (except a reversal) — it blocks the entry with an error instead, so you always know immediately when a posting is actually impossible with the cash on hand, rather than discovering a negative cash balance later.'},
  {kw:['flat interest','reducing balance','interest method'], a:'New Loan and new CIF forms now offer only Reducing-Balance interest (the standard method), so "Flat" is no longer a choice for new loans/CIF. Any older loan already carrying "Flat" from a restored backup still calculates and schedules correctly.'},
  {kw:['duplicate entry','duplicate warning','entered twice','posted twice'], a:'Both the Meeting screen and the Journal Voucher screen warn you (with "Post Anyway" / "Cancel") if an entry looks like it may already be posted — same member, same amount, same or very close date — so an accidental double-entry is caught before saving. A genuine repeat transaction is never blocked, only flagged for a second look.'},
  {kw:['due date','overdue reminder','cc due','bank loan due','term loan due'], a:'Once a Bank Loan (Term Loan) or Cash Credit facility\'s next instalment/interest falls due, a red reminder banner appears on EVERY screen (not just the Dashboard) naming the facility, account number and days overdue. It stays until a Drawal/Repayment is actually posted against that facility under Bank Loan to SHG.'},
  {kw:['monthly statement','monthly member statement','bulk statement','whatsapp statement','send statement','print statement','print all members','consolidated statement','consolidated monthly'], a:'Monthly Member Statements (Records → Statements) is a printable monthly SHG record. Pick a Financial Year and Month (default: the previous completed month) and the app builds, strictly as at that month-end, each member\'s Savings statement, a separate section for every loan (principal and interest kept apart, with instalments due, arrears and next due date), the month\'s transactions, and the member\'s position at month-end. A Consolidated Monthly Statement for the whole SHG adds savings and loan summaries, CIF / Revolving Fund / Bank Term Loan / Cash Credit shown separately, Receipts & Payments, accounting control checks and a signature block for President, Secretary and Treasurer. Print All Members prints the cover, the consolidated statement, every member on a new A4 page, and a control summary — after first running validation (you may view errors or print anyway). WhatsApp/Email carry only a short summary. Statement History records Generated, Printed, Shared and Sent separately; only Mark as Sent marks sent. Nothing is entered twice and no figure is calculated separately from the books, so a closed month can be reproduced later even after new transactions are entered.'},
  {kw:['average corpus','group corpus','opening corpus','closing corpus'], a:'Average Group Corpus, wherever it is used (NABARD Grading\'s Velocity of Lending, Panchsutra\'s Inter-loaning score), is calculated as (Opening Corpus + Closing Corpus) ÷ 2 for the exact period being assessed — both figures are reconstructed from the ledger exactly as they stood on those dates, not approximated from today\'s corpus.'},
  {kw:['difference','mismatch','discrepancy','not tally'], a:'Ask AI (not this Help Assistant) can find every difference/mismatch in your data in one go — try asking it "are there any differences or mismatches in my data?" there. It checks the Trial Balance, every meeting\'s counted-vs-entered cash, and all critical Data Quality issues together.'},
  {kw:['lokos','upload','export data','csv'], a:'LokOS Readiness & Export shows a GREEN/AMBER/RED readiness status and lets you download validated CSV files (Members, Savings, Loans, Transactions). This app does not connect to any official API — it prepares the data for whichever mechanism your SRLM/DAY-NRLM officially authorises.'},
  {kw:['closed period','close month','reopen','cannot post','locked'], a:'If a date falls in a closed period, go to Settings → Monthly/Annual Closing and reopen that month before posting. Close periods again once corrections are done, to prevent accidental changes to finalised records.'},
  {kw:['reverse','delete transaction','wrong entry','mistake','correct entry'], a:'Never delete a posted transaction. Open Transactions / Vouchers and click "Reverse" next to the entry — this posts an equal and opposite correcting entry and keeps a full audit trail, rather than erasing history.'},
  {kw:['member','add member','new member'], a:'Go to Members → "+ Add Member". Each member gets a unique ID automatically. You can edit details or change status (Active/Inactive/Exited) at any time from the same screen.'},
  {kw:['expense','expenses'], a:'Record expenses either inside a Meeting (Meeting Expenses section) or as a Journal Voucher under Transactions, selecting the correct Expense category and Cash/Bank as credit.'},
  {kw:['cash book','bank book'], a:'Cash Book and Bank Book (left menu) show every receipt and payment for that account with a running balance — they update automatically from every module, you never fill them in directly.'},
  {kw:['data quality','error','warning'], a:'Data Quality Check flags issues like negative balances, duplicate members, missing fields or a Trial Balance mismatch, each marked 🟢 Ready / 🟠 Attention Required / 🔴 Error, with enough detail to find and fix the record.'},
  {kw:['health','health check','storage','device'], a:'Health Check (left menu) gives a one-screen status of data quality, backup age, demo data status and device storage — check it periodically, especially before a long field trip.'},
  {kw:['reconciliation','bank statement'], a:'Bank Reconciliation (left menu) compares your book bank balance with the actual bank statement, adjusting for unpresented cheques, deposits in transit, bank charges and interest credited.'}
];
function helpAiAsk(q){
  q = (q||'').toLowerCase();
  if(!q.trim()) return null;
  let best=null, bestScore=0;
  HELP_KB.forEach(entry=>{
    let score=0;
    entry.kw.forEach(k=>{ if(q.includes(k)) score += k.split(' ').length; });
    if(score>bestScore){ bestScore=score; best=entry; }
  });
  return bestScore>0 ? best.a : null;
}
function viewHelpAI(){
  let html = `<div class="section-title"><h2>Help Assistant</h2></div>`;
  html += `<div class="msg info">This is an offline, built-in assistant that matches your question against this app's own Help content — it is not a live AI model and does not connect to the internet. For anything it can't answer, see Help &amp; Training or ask your Vitta Sakhi / bank branch.</div>`;
  html += `<div class="card"><form onsubmit="return helpAiSubmit(event)">
    <div class="field"><label>Ask a question about using this app</label><input name="q" id="helpAiInput" placeholder="e.g. How do I record a loan repayment?" autocomplete="off"></div>
    <button class="btn" type="submit">Ask</button>
  </form></div>`;
  if(HELP_CHAT.length){
    html += `<div class="card"><h3>Conversation</h3>`;
    HELP_CHAT.slice().reverse().forEach(c=>{
      html += `<div style="margin-bottom:12px"><div style="font-weight:600;color:var(--navy-2);font-size:13px">You asked</div><div style="font-size:13.5px;margin-bottom:6px">${esc(c.q)}</div>
        <div style="font-weight:600;color:var(--muted);font-size:12px">Help Assistant</div><div style="font-size:13.5px;color:var(--text)">${esc(c.a)}</div></div>`;
    });
    html += `</div>`;
  }
  html += `<div class="card"><h3>Try asking about…</h3><div class="row">${['Savings','Loan repayment','CIF','Trial Balance mismatch','Backup & restore','SHG Grading','Panchsutra','Registers','Complete sample data','Due date reminder','LokOS export','Closed period','Reversing an entry'].map(t=>`<button type="button" class="btn small secondary" onclick="helpAiQuick('${esc(t)}')">${esc(t)}</button>`).join('')}</div></div>`;
  return html;
}
function helpAiSubmit(ev){
  ev.preventDefault();
  const inp = document.getElementById('helpAiInput');
  const q = inp.value;
  if(!q.trim()) return false;
  const ans = helpAiAsk(q) || 'I don\'t have a ready answer for that yet. Try Help & Training in the left menu, or rephrase using a word like "savings", "loan", "repayment", "CIF", "backup", "grading" or "LokOS".';
  HELP_CHAT.push({q, a:ans});
  ROUTE='helpai'; render();
  setTimeout(()=>{ const el=document.getElementById('helpAiInput'); if(el) el.focus(); },0);
  return false;
}
function helpAiQuick(q){
  const ans = helpAiAsk(q) || 'I don\'t have a ready answer for that yet. Try Help & Training in the left menu.';
  HELP_CHAT.push({q, a:ans});
  render();
}

/* ============================================================ DEMO DATA */
// Every record created while DEMO_MODE is true carries demo:true, so it can be
// added and removed cleanly without ever touching real SHG data.
// Demo data runs from the SHG's financial year start (1-Apr-2025) all the way through the
// current month, so a new user sees a realistic, full multi-year history (year-wise statements,
// grading over a real 6-month window, bank reconciliation, TL/CC slab-wise interest, etc.) rather
// than a token few weeks of sample data.
function seedDemoDataCore(){
  DEMO_MODE = true;
  try{
    if(!DB.profile.name){
      DB.profile = Object.assign(DB.profile, {name:'DEMO — Jyoti Mahila SHG', shgId:'DEMO-001', state:'Haryana', district:'Gurugram', block:'Farrukhnagar',
        gp:'Demo GP', village:'Demo Village', voClf:'Demo VO', formationDate:'2023-04-01', meetingDay:'Monday', meetingFrequency:'Monthly',
        president:'Demo President', secretary:'Demo Secretary', treasurer:'Demo Treasurer'});
      DB.settings.demoProfileApplied = true;
    }
    if(!DB.profile.banks.length){
      DB.profile.banks.push({bank:'Demo Gramin Bank',branch:'Farrukhnagar',accno:'000DEMO0001234',ifsc:'DEMB0000001'});
      DB.settings.demoBankApplied = true;
    }
    const names = ['Sunita Devi','Rekha Kumari','Meena Yadav','Kamla Devi','Pooja Sharma','Anita Rani','Savita Devi','Geeta Kumari','Radha Devi','Suman Lata','Kavita Rani','Neelam Devi'];
    const newMembers = names.map(n=>({id:nextId('MEM'), name:n+' (DEMO)', fatherHusband:'S/o Demo', mobile:'9800000'+(100+Math.floor(Math.random()*900)), village:'Demo Village', doj:'2025-04-01', status:'Active', gender:'Female', relation:'W/o', occupation:'Agriculture', nominee:'', bankAccno:'', bankIfsc:'', demo:true}));
    DB.members = DB.members.concat(newMembers);
    const DEMO_START = '2025-04-01';
    if(accountBalance('CASH')===0 && accountBalance('BANK')===0){
      try{ postOpeningBalances(20000, 50000, DEMO_START); DB.settings.demoOpeningApplied = true; }catch(e){}
    }
    // A demo Cash Credit facility, so the TL/CC slab-wise interest tool and the NABARD Repeat
    // Linkage grading's CC-Ops auto-assessment both have real data to work with out of the box.
    let demoCC = null;
    try{
      demoCC = {id:nextId('BKLN'), type:'CC', loanAccountNo:'DEMOCC-0001', sanctionDate:DEMO_START, sanctionedAmount:100000, rate:10,
        tenureMonths:0, bankAccount:'', narration:'DEMO CC facility', status:'Active', interestSlabs:[{fromDate:DEMO_START, rate:10}], demo:true};
      DB.bankLoans.push(demoCC);
    }catch(e){}

    // Walk month-by-month from the FY start (1-Apr-2025) through the current month.
    const today = new Date();
    const endYM = today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
    const ymAdd = (ym,n)=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-1+n,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
    const monthsBetweenYM = (a,b)=>{ const [ay,am]=a.split('-').map(Number); const [by,bm]=b.split('-').map(Number); return (by-ay)*12+(bm-am); };
    const totalMonths = monthsBetweenYM('2025-04', endYM);
    let lastCCInterestPosted = DEMO_START;

    for(let i=0; i<=totalMonths; i++){
      const ym = ymAdd('2025-04', i);
      let dateStr = ym+'-04';
      if(dateStr > todayStr()){
        // The 4th of this month hasn't arrived yet. Since the loop only ever runs through the
        // CURRENT month (totalMonths is derived from today's own year-month), every earlier
        // iteration's 4th has already passed — this can only be happening on the FINAL iteration,
        // for whichever few days of the current month have elapsed so far. Posting nothing at all
        // for the current month used to leave it with zero meetings/savings/repayment — which is
        // exactly what made the Dashboard's Panchsutra chart and the Grading screens show a flat
        // 0% for Regular Meetings/Savings/Inter-loaning/Repayment on the 1st-3rd of every month,
        // even though the demo SHG has 18 months of real history right behind it. Posting this
        // month's meeting on TODAY's date instead (only for the current, final month) keeps the
        // demo always showing real activity in the month the person is actually looking at.
        if(i===totalMonths) dateStr = todayStr();
        else break; // a genuinely future month — should not happen given the loop bounds, kept as a safety net
      }
      if(isPeriodClosed(dateStr)) continue;
      // These accumulate the ACTUAL amounts posted below for this month, so the meeting record
      // pushed at the end (used by the Meetings list/Details screens) reflects real figures
      // instead of hard-coded zeros that would silently disagree with the real ledger.
      let present=0, fineTotal=0, savingsTotal=0, principalTotal=0, interestTotal=0, newLoansTotal=0;
      newMembers.forEach((m,idx)=>{
        const isPresent = Math.random()>0.1;
        if(isPresent){ present++;
          const savAmt = 100+Math.round(Math.random()*50);
          try{ postTxn({date:dateStr,type:'Savings',debit:'CASH',credit:'MEMBER_SAVINGS',amount:savAmt,memberId:m.id,narration:'DEMO meeting savings — '+m.name}); savingsTotal += savAmt; }catch(e){}
          if(Math.random()<0.08){
            const fine = 20+Math.round(Math.random()*30);
            try{ postTxn({date:dateStr,type:'Fine',debit:'CASH',credit:'FINE_INCOME',amount:fine,memberId:m.id,narration:'DEMO late-attendance fine — '+m.name}); fineTotal += fine; }catch(e){}
          }
        }
        if(i===0 && idx<4){
          const amt = 5000+idx*1000;
          const loan = {id:nextId('LOAN'), memberId:m.id, purpose:'Petty business (DEMO)', sanctionDate:dateStr, disbursementDate:dateStr, principal:amt, interestRate:12, instalments:10, interestMethod:'reducing', status:'Active', nextDueDate: addMonths(dateStr,1), demo:true};
          // Only add the loan record if its disbursement actually posts — pushing it first and
          // relying on this try/catch to swallow a failed postTxn() (e.g. the demo cash balance
          // genuinely ran out that month) used to leave an orphaned loan behind: a principal the
          // Loan Register showed but the ledger never received, which is exactly what later
          // surfaced as a "ledger balance and repayment schedule disagree" Data Quality error.
          try{ postTxn({date:dateStr,type:'Disbursement',debit:'MEMBER_LOANS',credit:'CASH',amount:amt,memberId:m.id,loanId:loan.id,narration:'DEMO loan disbursed — '+m.name}); DB.loans.push(loan); newLoansTotal += amt; }catch(e){}
        }
        // A second wave of loans a year in, so the demo history shows more than one lending cycle.
        if(i===12 && idx>=4 && idx<8){
          const amt = 8000+(idx-4)*1500;
          const loan = {id:nextId('LOAN'), memberId:m.id, purpose:'Petty business, cycle 2 (DEMO)', sanctionDate:dateStr, disbursementDate:dateStr, principal:amt, interestRate:12, instalments:10, interestMethod:'reducing', status:'Active', nextDueDate: addMonths(dateStr,1), demo:true};
          try{ postTxn({date:dateStr,type:'Disbursement',debit:'MEMBER_LOANS',credit:'CASH',amount:amt,memberId:m.id,loanId:loan.id,narration:'DEMO loan disbursed — '+m.name}); DB.loans.push(loan); newLoansTotal += amt; }catch(e){}
        }
        if(i>0){
          const loan = DB.loans.filter(l=>l.memberId===m.id && l.status!=='Closed' && l.demo && l.disbursementDate<dateStr).sort((a,b)=>a.disbursementDate<b.disbursementDate?1:-1)[0];
          // Cap the repayment at what is ACTUALLY still outstanding, and skip entirely once
          // nothing is left to repay. `loanOutstanding(loan.id).principal || inst` (the previous
          // form of this line) looks like a safe fallback but is a real bug: once a loan is fully
          // repaid, outstanding is exactly 0, and `0 || inst` evaluates to `inst` in JavaScript
          // (0 is falsy) — silently posting a further instalment against an already-settled loan,
          // every month, for the rest of the demo period. That is exactly how demo loans ended up
          // showing as repaid for more than their principal, flagged as a red Data Quality error.
          const outstandingBefore = loan ? loanOutstanding(loan.id).principal : 0;
          if(loan && Math.random()>0.2 && outstandingBefore>0.5){
            const inst = Math.round(loan.principal/loan.instalments);
            const rp = Math.min(inst, outstandingBefore);
            const ri = Math.round(outstandingBefore*loan.interestRate/1200);
            try{
              postTxn({date:dateStr,type:'Loan Repayment',debit:'CASH',credit:'MEMBER_LOANS',amount:rp,memberId:m.id,loanId:loan.id,narration:'DEMO principal repayment — '+m.name});
              principalTotal += rp;
              postTxn({date:dateStr,type:'Interest Received',debit:'CASH',credit:'INTEREST_INCOME',amount:ri,memberId:m.id,loanId:loan.id,narration:'DEMO interest — '+m.name});
              interestTotal += ri;
            }catch(e){}
          }
        }
      });
      // Revolving Fund receipt — every other facility (CIF, Cash Credit) already had a demo entry
      // here, but Revolving Fund never did, leaving that menu entirely empty under Demo Data (the
      // separate "Complete Sample Data" generator always had one). Posted in the very first month,
      // same as a real SHG's RF typically arrives early in its life.
      if(i===0){ try{ postTxn({date:dateStr,type:'Revolving Fund Receipt',debit:'BANK',credit:'REVOLVING_FUND',amount:20000,narration:'DEMO Revolving Fund received from VO/CLF'}); DB.revolvingFund.push({date:dateStr,source:'Demo VO/CLF',amount:20000,rate:0,period:60,bank:'BANK',demo:true}); }catch(e){} }
      if(i===1){ try{ const demoCifId = nextId('CIF'); postTxn({date:dateStr,type:'CIF Receipt',debit:'BANK',credit:'CIF',amount:150000,cifId:demoCifId,narration:'DEMO CIF received from VO/CLF ('+demoCifId+')'}); DB.cif.push({id:demoCifId,date:dateStr,source:'Demo VO/CLF',amount:150000,rate:9,period:36,interestMethod:'reducing',frequency:'Monthly',bank:'BANK',status:'Active',demo:true});}catch(e){} }
      if(i===2 && demoCC){ try{ postTxn({date:dateStr,type:'Bank Loan Drawal',debit:'BANK',credit:'BANK_CC',amount:40000,bankLoanId:demoCC.id,narration:'DEMO CC drawal'}); }catch(e){} }
      if(i>0 && i%3===0){ try{ postTxn({date:dateStr,type:'Bank Interest Credited',debit:'BANK',credit:'BANK_INTEREST',amount:300+Math.round(Math.random()*500),narration:'DEMO quarterly bank interest credited'}); }catch(e){} }
      if(i===5){ try{ postTxn({date:dateStr,type:'Donation',debit:'CASH',credit:'DONATION_INCOME',amount:5000,narration:'DEMO donation received'}); }catch(e){} }
      // Post the CC facility's slab-wise interest every quarter, tallying with the facility's own ledger.
      if(demoCC && i>0 && i%3===0){
        try{
          const calc = computeBankLoanInterestSlabwise(demoCC.id, lastCCInterestPosted, dateStr);
          if(calc.total>0){ postTxn({date:dateStr,type:'Bank Loan Interest',debit:'INTEREST_EXPENSE',credit:'BANK',bankLoanId:demoCC.id,amount:calc.total,narration:'DEMO CC interest — slab-wise'}); }
          lastCCInterestPosted = addMonths(dateStr,1).slice(0,8)+'01';
        }catch(e){}
      }
      try{ postTxn({date:dateStr,type:'Expense',debit:'EXP_Stationery',credit:'CASH',amount:150,narration:'DEMO stationery expense'}); }catch(e){}
      // Minutes of Meeting — every demo meeting gets a real Attendance line plus one rotating
      // standard agenda item (same bilingual-friendly pool "Complete Sample Data" uses), so the
      // Meetings screen, meeting Details and the "Minutes of Meeting" register all show genuine
      // past minutes for every historical month under Demo Data too, not just for today's meeting.
      const demoAttendanceNote = 'Present ('+present+'): — individual names not tracked in Demo Data, see Attendance % above. Absent ('+(newMembers.length-present)+'): —.';
      const demoAgendaItem = SAMPLE_AGENDA_TOPICS[i % SAMPLE_AGENDA_TOPICS.length];
      DB.meetings.push({id:nextId('MTG'), date:dateStr, totalMembers:newMembers.length, present,
        totals:{savings:savingsTotal, principal:principalTotal, interest:interestTotal, newLoans:newLoansTotal, expenses:150, fines:fineTotal},
        minutes:[{topic:'Attendance', discussion:demoAttendanceNote}, demoAgendaItem], demo:true});
    }
    DB.settings.demoDataLoaded = true;
    logAudit('LOAD_DEMO','Demo SHG data generated ('+DEMO_START+' to '+todayStr()+')');
  } finally {
    DEMO_MODE = false;
  }
}
function loadDemoData(){
  if(DB.settings.demoDataLoaded){ alert('Demo data is already loaded. Use "Clear Demo Data" first if you want to regenerate it.'); return; }
  if(!confirm('This will add a demo SHG with sample members, meetings, savings, loans and CIF, clearly tagged as DEMO. Continue?')) return;
  seedDemoDataCore();
  flash('ok','Demo data loaded — every demo record is tagged internally and can be removed cleanly any time with "Clear Demo Data" in Backup & Restore.');
  render();
}
function clearDemoData(){
  if(!DB.settings.demoDataLoaded && !DB.members.some(m=>m.demo)){ alert('No demo data is currently loaded.'); return; }
  if(!confirm('Remove all demo records? Your real SHG data (if any) will not be touched.')) return;
  DB.members = DB.members.filter(m=>!m.demo);
  DB.loans = DB.loans.filter(l=>!l.demo);
  DB.meetings = DB.meetings.filter(mt=>!mt.demo);
  DB.cif = DB.cif.filter(c=>!c.demo);
  // Revolving Fund and the demo Cash Credit facility are both tagged demo:true when generated
  // (see seedDemoDataCore()), but were never actually removed here — "Clear Demo Data" claimed to
  // remove ALL demo records while silently leaving these two behind as permanent ghost entries.
  DB.revolvingFund = DB.revolvingFund.filter(r=>!r.demo);
  DB.bankLoans = DB.bankLoans.filter(b=>!b.demo);
  DB.transactions = DB.transactions.filter(t=>!t.demo);
  if(DB.settings.demoProfileApplied){
    Object.assign(DB.profile, {name:'', shgId:'', state:'', district:'', block:'', gp:'', village:'', voClf:'',
      formationDate:'', president:'', secretary:'', treasurer:''});
    DB.settings.demoProfileApplied = false;
  }
  if(DB.settings.demoBankApplied){
    DB.profile.banks = DB.profile.banks.filter(b=>b.accno!=='000DEMO0001234');
    DB.settings.demoBankApplied = false;
  }
  if(DB.settings.demoOpeningApplied){
    DB.settings.openingCash = 0; DB.settings.openingBank = 0; DB.settings.openingDate = '';
    DB.settings.demoOpeningApplied = false;
  }
  DB.settings.demoDataLoaded = false;
  logAudit('CLEAR_DEMO','All demo records removed');
  flash('ok','Demo data cleared.');
  ROUTE='dashboard'; render();
}

/* ============================================================ COMPLETE SAMPLE DATA (LEARNING) ============================================================ */
// A SEPARATE, fully deterministic dataset from the randomised "Load Sample Demo Data" above —
// every field on every record is filled in (not just the minimum needed to make a screen work),
// so a user can see every part of the app populated with realistic, complete records: 15 members
// with every Member field filled, an SHG Profile with every field filled, monthly meetings from
// 1-Apr-2025 to date each with a filled agenda (not just attendance), ₹100/member/month savings,
// member loans with real repayments, a Revolving Fund receipt (₹20,000), a CIF tranche
// (₹1,50,000, with a repayment), and BOTH a Term Loan and a Cash Credit facility borrowed by the
// SHG itself from the bank, each drawn down and partly repaid. Tagged `sample:true` throughout
// (see postTxn's SAMPLE_MODE tag) — entirely independent of the `demo:true` Load/Clear Demo Data
// feature above, so either, both or neither can be loaded at the same time without interfering.
//
// Deliberately built by constructing the same record shapes the real screens themselves save
// (Member, Meeting, Loan, CIF, Revolving Fund, Bank Loan) and posting through postTxn()/logAudit()
// directly — exactly the pattern already used by seedDemoDataCore() above — rather than by faking
// FormData through the on-screen forms, which would mean temporarily replacing the real, global
// window.FormData constructor in a function that ships in the production app.
const SAMPLE_AGENDA_TOPICS = [
  {topic:'Collection of Monthly Savings', discussion:'Monthly savings of ₹100 per member collected and entered in individual passbooks; running balances read out for verification by members present.'},
  {topic:'Review of Loan Repayments', discussion:'Instalment-wise recovery position reviewed member-wise; members with an instalment due next month reminded to keep it ready.'},
  {topic:'Loan Applications & Sanction', discussion:'Loan applications received from members discussed for purpose, amount and repayment capacity; eligible applications sanctioned by group consensus.'},
  {topic:'CIF / Bank Linkage Update', discussion:'Status of the Community Investment Fund and the SHG\'s bank credit linkage (Term Loan/Cash Credit) shared with members; utilisation and repayment discipline discussed.'},
  {topic:'Revolving Fund Utilisation Review', discussion:'Use of the Revolving Fund support received from the Village Organisation reviewed, to ensure it continues to strengthen the group\'s internal-lending corpus.'},
  {topic:'Attendance & Group Discipline', discussion:'Importance of regular attendance and timely savings/repayment discussed; members appreciated for consistent participation this month.'},
  {topic:'Health & Social Awareness', discussion:'Brief awareness discussion on hygiene, nutrition and government welfare schemes relevant to member households.'},
  {topic:'Book-keeping & Records Review', discussion:'Cashbook, ledger and member passbooks reviewed and reconciled with the bookkeeper before closing the meeting.'},
  {topic:'Preparation for Grading / Audit', discussion:'Members briefed on the upcoming SHG grading/audit process and the importance of keeping books accurate and up to date.'},
  {topic:'Livelihood & Income Generation', discussion:'Members shared updates on their individual/group livelihood activities; ideas for skill training and market linkage discussed.'}
];
function seedCompleteSampleData(){
  SAMPLE_MODE = true;
  try{
    if(!DB.profile.name){
      Object.assign(DB.profile, {
        name:'Saraswati Mahila SHG', shgId:'SHG-SAMPLE-001', state:'Haryana', district:'Gurugram', block:'Farrukhnagar',
        gp:'Kasan Gram Panchayat', village:'Kasan', voClf:'Kasan Village Organisation',
        formationDate:'2025-04-01', meetingDay:'Monday', meetingFrequency:'Monthly', financialYearStart:'04-01',
        president:'Sunita Devi', secretary:'Rekha Kumari', treasurer:'Meena Yadav', contact:'9811100001'
      });
      DB.settings.sampleProfileApplied = true;
    }
    if(!DB.profile.banks.length){
      DB.profile.banks.push({bank:'State Bank of India', branch:'Farrukhnagar', accno:'38921456700', ifsc:'SBIN0007865', upiId:'saraswatishg@sbi', upiLinked:true});
      DB.settings.sampleBankApplied = true;
    }
    const bankAcctStr = DB.profile.banks.length ? (DB.profile.banks[0].bank+' - '+DB.profile.banks[0].accno) : '';
    const meetingPlace = (DB.profile.village||'Kasan')+' Community Hall';

    // --- 15 Members, every field filled ---
    const memberSeed = [
      {name:'Sunita Devi',   husband:'Ram Kumar',       occupation:'Dairy Farming',   nominee:'Ram Kumar (Husband)'},
      {name:'Rekha Kumari',  husband:'Suresh Chand',    occupation:'Tailoring',       nominee:'Suresh Chand (Husband)'},
      {name:'Meena Yadav',   husband:'Vijay Singh',     occupation:'Agriculture',     nominee:'Vijay Singh (Husband)'},
      {name:'Kamla Devi',    husband:'Om Prakash',      occupation:'Petty Shop',      nominee:'Om Prakash (Husband)'},
      {name:'Pooja Sharma',  husband:'Ashok Kumar',     occupation:'Handicrafts',     nominee:'Ashok Kumar (Husband)'},
      {name:'Anita Rani',    husband:'Rajesh Kumar',    occupation:'Dairy Farming',   nominee:'Rajesh Kumar (Husband)'},
      {name:'Savita Devi',   husband:'Mahender Singh',  occupation:'Agriculture',     nominee:'Mahender Singh (Husband)'},
      {name:'Geeta Kumari',  husband:'Naresh Kumar',    occupation:'Tailoring',       nominee:'Naresh Kumar (Husband)'},
      {name:'Radha Devi',    husband:'Satpal Singh',    occupation:'Petty Shop',      nominee:'Satpal Singh (Husband)'},
      {name:'Suman Lata',    husband:'Jai Bhagwan',     occupation:'Handicrafts',     nominee:'Jai Bhagwan (Husband)'},
      {name:'Kavita Rani',   husband:'Dharmender',      occupation:'Dairy Farming',   nominee:'Dharmender (Husband)'},
      {name:'Neelam Devi',   husband:'Ravinder Singh',  occupation:'Agriculture',     nominee:'Ravinder Singh (Husband)'},
      {name:'Usha Rani',     husband:'Baljeet Singh',   occupation:'Poultry Farming', nominee:'Baljeet Singh (Husband)'},
      {name:'Vimla Devi',    husband:'Krishan Kumar',   occupation:'Tailoring',       nominee:'Krishan Kumar (Husband)'},
      {name:'Shanti Devi',   husband:'Hoshiyar Singh',  occupation:'Petty Shop',      nominee:'Hoshiyar Singh (Husband)'}
    ];
    const newMembers = memberSeed.map((s,idx)=>({
      id: nextId('MEM'), name:s.name, fatherHusband:s.husband, relation:'W/o', gender:'Female',
      mobile:'98111'+String(10001+idx).padStart(5,'0'),
      email:s.name.toLowerCase().replace(/[^a-z]+/g,'.')+'@sample-shg.in',
      village: DB.profile.village||'Kasan', doj:'2025-04-01', status:'Active', occupation:s.occupation, nominee:s.nominee,
      bankAccno:'3892145'+String(6800+idx).padStart(4,'0'), bankIfsc:'SBIN0007865', sample:true
    }));
    DB.members = DB.members.concat(newMembers);

    // --- Opening balances (only if this device has no cash/bank figures yet) ---
    if(accountBalance('CASH')===0 && accountBalance('BANK')===0){
      try{ postOpeningBalances(20000, 80000, '2025-04-01'); DB.settings.sampleOpeningApplied = true; }catch(e){}
    }

    // --- Revolving Fund — ₹20,000 (RF has no repayment feature in this app; a receipt is the whole record) ---
    const RF_DATE = '2025-04-07';
    try{
      postTxn({date:RF_DATE, type:'Revolving Fund Receipt', debit:'BANK', credit:'REVOLVING_FUND', amount:20000, narration:'Revolving Fund received from '+(DB.profile.voClf||'Village Organisation')});
      DB.revolvingFund.push({date:RF_DATE, source:(DB.profile.voClf||'Village Organisation'), amount:20000, rate:0, period:60, bank:'BANK', sample:true});
    }catch(e){}

    // --- CIF — ₹1,50,000, received then partly repaid ---
    const CIF_DATE = '2025-05-02';
    const cifRec = { id: nextId('CIF'), date:CIF_DATE, source:(DB.profile.voClf||'Village Organisation')+'/CLF', amount:150000, rate:9,
      period:36, interestMethod:'reducing', frequency:'Monthly', bank:'BANK', status:'Active', sample:true };
    try{
      postTxn({date:CIF_DATE, type:'CIF Receipt', debit:'BANK', credit:'CIF', amount:150000, cifId:cifRec.id, narration:'CIF received from '+cifRec.source+' ('+cifRec.id+')'});
      DB.cif.push(cifRec);
    }catch(e){}
    const CIF_REPAY_DATE = '2026-02-02';
    if(CIF_REPAY_DATE<=todayStr()){
      try{
        const cifOut = cifTrancheOutstanding(cifRec.id);
        const cifRP = Math.min(15000, cifOut);
        const cifRI = Math.round(cifOut*cifRec.rate/1200);
        if(cifRP>0) postTxn({date:CIF_REPAY_DATE, type:'CIF Repayment', debit:'CIF', credit:'BANK', amount:cifRP, cifId:cifRec.id,
          narration:'Principal repaid — '+cifRec.id+' — instalment repayment to '+cifRec.source});
        if(cifRI>0) postTxn({date:CIF_REPAY_DATE, type:'CIF Interest', debit:'INTEREST_EXPENSE', credit:'BANK', amount:cifRI, cifId:cifRec.id,
          narration:'Interest paid — '+cifRec.id});
        if(cifTrancheOutstanding(cifRec.id)<=0.5) cifRec.status='Closed';
      }catch(e){}
    }

    // --- Bank Loan to SHG: Term Loan ---
    const tl = { id: nextId('BKLN'), type:'TL', loanAccountNo:'TL-SBI-778899', sanctionDate:'2025-04-05', sanctionedAmount:300000,
      rate:9.5, tenureMonths:36, bankAccount:bankAcctStr, repayFrequency:'Monthly', instalmentAmount:9500, nextDueDate:'',
      narration:'Term Loan availed for group livelihood & income-generation activities', status:'Active',
      interestSlabs:[{fromDate:'2025-04-05', rate:9.5}], sample:true };
    DB.bankLoans.push(tl);
    logAudit('BANK_LOAN_SANCTIONED', tl.id+' (TL, A/c No. '+tl.loanAccountNo+') sanctioned — '+rupee(300000));
    try{
      postTxn({date:'2025-04-07', type:'Bank Loan Drawal', debit:'BANK', credit:'BANK_TL', amount:200000, bankLoanId:tl.id,
        narration:'Drawal against '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' → '+bankAcctStr+'] — full disbursement received into SHG bank account'});
      tl.nextDueDate = addPeriod('2025-04-07',1,'Monthly');
    }catch(e){}
    [['2025-07-10',15000,4750], ['2026-01-10',15000,4275], ['2026-07-10',15000,3800]].forEach(([d,pr,it])=>{
      if(d>todayStr() || tl.status==='Closed') return;
      try{
        const outstanding = bankLoanOutstanding(tl.id);
        const rp = Math.min(pr, outstanding);
        if(rp<=0) return;
        postTxn({date:d, type:'Bank Loan Repayment', debit:'BANK_TL', credit:'BANK', amount:rp, bankLoanId:tl.id,
          narration:'Principal repaid — '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' ← '+bankAcctStr+'] — instalment repayment'});
        if(it>0) postTxn({date:d, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:'BANK', amount:it, bankLoanId:tl.id,
          narration:'Interest paid — '+tl.id+' (TL) [A/c No. '+tl.loanAccountNo+' ← '+bankAcctStr+'] — instalment interest'});
        if(bankLoanOutstanding(tl.id)<=0.5){ tl.status='Closed'; tl.nextDueDate=''; }
        else tl.nextDueDate = addPeriod(d, 1, tl.repayFrequency||'Monthly');
      }catch(e){}
    });

    // --- Bank Loan to SHG: Cash Credit ---
    const cc = { id: nextId('BKLN'), type:'CC', loanAccountNo:'CC-SBI-556677', sanctionDate:'2025-04-05', sanctionedAmount:150000,
      rate:11, tenureMonths:0, bankAccount:bankAcctStr, repayFrequency:'Quarterly', instalmentAmount:4125, nextDueDate:'',
      narration:'Cash Credit facility for working-capital support to internal lending', status:'Active',
      interestSlabs:[{fromDate:'2025-04-05', rate:11}], sample:true };
    DB.bankLoans.push(cc);
    logAudit('BANK_LOAN_SANCTIONED', cc.id+' (CC, A/c No. '+cc.loanAccountNo+') sanctioned — '+rupee(150000));
    try{
      postTxn({date:'2025-04-09', type:'Bank Loan Drawal', debit:'BANK', credit:'BANK_CC', amount:80000, bankLoanId:cc.id,
        narration:'Drawal against '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' → '+bankAcctStr+'] — working-capital drawdown'});
      cc.nextDueDate = addPeriod('2025-04-09',1,'Quarterly');
    }catch(e){}
    let lastCCInt = '2025-04-09';
    ['2025-07-09','2026-01-09','2026-07-09'].forEach(d=>{
      if(d>todayStr()) return;
      try{
        const calc = computeBankLoanInterestSlabwise(cc.id, lastCCInt, d);
        if(calc.total>0) postTxn({date:d, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:'BANK', bankLoanId:cc.id, amount:calc.total,
          narration:'Interest paid — '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' ← '+bankAcctStr+'] — slab-wise interest'});
        lastCCInt = d;
        cc.nextDueDate = addPeriod(d, 1, cc.repayFrequency||'Quarterly');
      }catch(e){}
    });
    if('2026-02-09'<=todayStr()){
      try{
        const ccOut = bankLoanOutstanding(cc.id);
        const ccRP = Math.min(20000, ccOut);
        if(ccRP>0){
          postTxn({date:'2026-02-09', type:'Bank Loan Repayment', debit:'BANK_CC', credit:'BANK', amount:ccRP, bankLoanId:cc.id,
            narration:'Principal repaid — '+cc.id+' (CC) [A/c No. '+cc.loanAccountNo+' ← '+bankAcctStr+'] — partial CC principal repayment'});
          if(bankLoanOutstanding(cc.id)<=0.5){ cc.status='Closed'; cc.nextDueDate=''; }
        }
      }catch(e){}
    }

    // --- Member Loans: three "standalone" disbursement waves (like a real New Loan entry, not
    // tied to a specific meeting) covering 14 of the 15 members; the 15th member's loan is
    // sanctioned live in a meeting below (Wave C), so both disbursement paths are demonstrated ---
    // Disbursed via BANK, not cash-in-hand — these standalone waves total well beyond the SHG's
    // modest opening cash of ₹20,000 (a realistic amount for a village meeting's cash box), and
    // cash-in-hand can never go negative (postTxn() itself refuses that). A bank transfer for a
    // sanctioned loan is also simply how most SHGs actually disburse a larger loan in practice.
    function disburseSampleLoan(member, principal, rate, instalments, purpose, dateStr){
      if(dateStr>todayStr()) return null;
      const loan = { id: nextId('LOAN'), memberId:member.id, purpose, sanctionDate:dateStr, disbursementDate:dateStr, mode:'BANK',
        principal, interestRate:rate, instalments, frequency:'Monthly', interestMethod:'reducing', status:'Active',
        nextDueDate: addPeriod(dateStr,1,'Monthly'), sample:true };
      // IMPORTANT: post the disbursement FIRST, and only add the loan record to DB.loans if that
      // succeeds. Pushing the record before postTxn() could leave an orphaned loan (a record with
      // no matching transaction) if postTxn() ever throws, which produces a permanent "ledger balance
      // and repayment schedule disagree" Data Quality defect. See saveLoan()/seedDemoDataCore() for
      // the same fix applied consistently across every loan-creation path.
      try{
        postTxn({date:dateStr, type:'Disbursement', debit:'MEMBER_LOANS', credit:'BANK', amount:principal, memberId:member.id, loanId:loan.id,
          narration:'Loan disbursed (Bank transfer) — '+member.name});
        DB.loans.push(loan);
        logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+member.name+' — '+rupee(principal));
      }catch(e){}
      return loan;
    }
    const wavePurposes = ['Dairy animal purchase','Tailoring equipment','Agricultural inputs','Petty shop stock','Handicraft raw material','Dairy animal purchase','Agricultural inputs','Petty shop stock'];
    newMembers.slice(0,8).forEach((m,idx)=>disburseSampleLoan(m, 6000+idx*1000, 12, 10, wavePurposes[idx], '2025-04-02'));
    const wavePurposesB = ['Poultry farming','Handicraft raw material','Dairy animal purchase','Agricultural inputs'];
    newMembers.slice(8,12).forEach((m,idx)=>disburseSampleLoan(m, 8000+idx*1500, 12, 10, wavePurposesB[idx], '2025-10-02'));
    disburseSampleLoan(newMembers[13], 9000, 13, 6, 'Tailoring equipment upgrade', '2026-06-02');
    disburseSampleLoan(newMembers[14], 9500, 13, 6, 'Petty shop expansion', '2026-06-02');

    // --- Monthly meetings: 1-Apr-2025 through the current month, ₹100/member/month savings,
    // full attendance, loan repayments, a filled agenda every time, plus periodic expense,
    // fine, withdrawal, bank deposit and reconciliation entries so every optional field on the
    // Meeting record is exercised at least once across the run. ---
    const ymAdd = (ym,n)=>{ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-1+n,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
    const monthsBetweenYM = (a,b)=>{ const [ay,am]=a.split('-').map(Number); const [by,bm]=b.split('-').map(Number); return (by-ay)*12+(bm-am); };
    const today = new Date();
    const endYM = today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
    const totalMonths = monthsBetweenYM('2025-04', endYM);
    const presentIds = newMembers.map(m=>m.id);

    for(let i=0; i<=totalMonths; i++){
      const ym = ymAdd('2025-04', i);
      const dateStr = ym+'-04';
      if(dateStr>todayStr()) break;
      if(isPeriodClosed(dateStr)) continue;
      const meetingId = nextId('MTG');
      let savingsTotal=0, principalTotal=0, interestTotal=0, fineTotal=0, wdTotal=0, newLoansTotal=0;

      newMembers.forEach(m=>{
        try{ postTxn({date:dateStr, type:'Savings', debit:'CASH', credit:'MEMBER_SAVINGS', amount:100, memberId:m.id, meetingId,
          narration:'Meeting savings — '+m.name}); savingsTotal += 100; }catch(e){}
      });

      // A live, meeting-sanctioned new loan for the 15th member (Wave C) — the other 14 members'
      // loans were disbursed via the standalone New Loan path above.
      if(i===3){
        const nlMember = newMembers[12];
        const loan = { id: nextId('LOAN'), memberId:nlMember.id, purpose:'Poultry shed construction', sanctionDate:dateStr, disbursementDate:dateStr, mode:'CASH',
          principal:7000, interestRate:11, instalments:8, frequency:'Monthly', interestMethod:'reducing', status:'Active',
          nextDueDate: addPeriod(dateStr,1,'Monthly'), sample:true };
        try{
          postTxn({date:dateStr, type:'Disbursement', debit:'MEMBER_LOANS', credit:'CASH', amount:7000, memberId:nlMember.id, loanId:loan.id, meetingId,
            narration:'Loan disbursed — '+nlMember.name+' (sanctioned in meeting)'});
          DB.loans.push(loan);
          logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+nlMember.name+' — '+rupee(7000)+' (via meeting)');
          newLoansTotal += 7000;
        }catch(e){}
      }

      // Loan repayments — every sample loan disbursed in an EARLIER calendar month than this
      // meeting (never the same month it was disbursed in, which would collect an instalment
      // before one is actually due) gets its reducing-balance instalment collected here, capped
      // at whatever is actually still outstanding/due so nothing ever over-posts. Interest is
      // charged only on the principal actually outstanding BEFORE this instalment's principal is
      // deducted — the same reducing-balance definition generateLoanSchedule() uses everywhere
      // else — never a flat rate on the original principal.
      DB.loans.filter(l=>l.sample && l.status==='Active' && l.disbursementDate<dateStr && l.disbursementDate.slice(0,7)!==dateStr.slice(0,7)).forEach(loan=>{
        try{
          const outstanding = loanOutstanding(loan.id).principal;
          if(outstanding<=0.5) return;
          const inst = Math.round(loan.principal/loan.instalments);
          const rp = Math.min(inst, outstanding);
          const ri = Math.round(outstanding*loan.interestRate/1200);
          postTxn({date:dateStr, type:'Loan Repayment', debit:'CASH', credit:'MEMBER_LOANS', amount:rp, memberId:loan.memberId, loanId:loan.id, meetingId,
            narration:'Principal repayment — '+memberName(loan.memberId)+' ('+loan.id+')'});
          principalTotal += rp;
          if(ri>0){
            postTxn({date:dateStr, type:'Interest Received', debit:'CASH', credit:'INTEREST_INCOME', amount:ri, memberId:loan.memberId, loanId:loan.id, meetingId,
              narration:'Interest received — '+memberName(loan.memberId)+' ('+loan.id+')'});
            interestTotal += ri;
          }
          if(loanEligibleForClosure(loan)){ loan.status='Closed'; loan.nextDueDate=''; logAudit('CLOSE_LOAN', loan.id+' marked closed (fully repaid)'); }
        }catch(e){}
      });

      // A token fine (once) and a token savings withdrawal (once), so both fields are exercised.
      if(i===5){ try{ postTxn({date:dateStr, type:'Fine', debit:'CASH', credit:'FINE_INCOME', amount:20, memberId:newMembers[2].id, meetingId,
        narration:'Fine for late arrival — '+newMembers[2].name}); fineTotal += 20; }catch(e){} }
      if(i===10){ try{ postTxn({date:dateStr, type:'Savings Withdrawal', debit:'MEMBER_SAVINGS', credit:'CASH', amount:300, memberId:newMembers[5].id, meetingId,
        narration:'Savings withdrawal — '+newMembers[5].name+' (medical need)'}); wdTotal += 300; }catch(e){} }

      // A small meeting expense every time (Stationery, approved by the Secretary) — every
      // meeting's Expense field is filled, not just left at zero.
      try{ postTxn({date:dateStr, type:'Expense', debit:'EXP_Stationery', credit:'CASH', amount:100, meetingId,
        narration:'Stationery & register expense — Approved by '+(DB.profile.secretary||'Secretary')}); }catch(e){}

      // A periodic bank deposit of surplus cash, filling the Meeting record's bankDeposit field
      // (amount/bankAccount/ref) at least several times across the run.
      let bankDeposit = null;
      if(i%3===2){
        const depositAmt = Math.min(5000, Math.max(0, accountBalance('CASH')));
        if(depositAmt>100){
          const ref = 'DEP-'+dateStr.replace(/-/g,'');
          try{
            postTxn({date:dateStr, type:'Bank Deposit', debit:'BANK', credit:'CASH', amount:depositAmt, meetingId,
              narration:'Cash deposited to bank (meeting collection) — '+bankAcctStr+' · Ref# '+ref+' · Routine monthly surplus deposit'});
            bankDeposit = {amount:depositAmt, bankAccount:bankAcctStr, ref};
          }catch(e){}
        }
      }

      const attendanceNote = 'Present ('+presentIds.length+'): '+newMembers.map(m=>m.name).join(', ')+'. Absent (0): —.';
      const agendaItem = SAMPLE_AGENDA_TOPICS[i % SAMPLE_AGENDA_TOPICS.length];
      const minutes = [{topic:'Attendance', discussion:attendanceNote}, agendaItem];

      const totalCollection = Math.round((savingsTotal+principalTotal+interestTotal+fineTotal)*100)/100;
      // A single deliberate small reconciliation mismatch (once), so the "counted vs entries"
      // difference feature is also demonstrated — every other meeting reconciles exactly.
      const actualReceived = (i===8) ? Math.round((totalCollection-50)*100)/100 : totalCollection;

      DB.meetings.push({
        id: meetingId, date:dateStr, place:meetingPlace, totalMembers:newMembers.length, present:newMembers.length,
        presentIds:presentIds.slice(), absentIds:[],
        totals:{savings:savingsTotal, principal:principalTotal, interest:interestTotal, fines:fineTotal, withdrawals:wdTotal, newLoans:newLoansTotal, expenses:100},
        actualReceived, mode:'CASH', closingCash:accountBalance('CASH'), minutes, bankDeposit,
        postedBy:DB.settings.currentUserName, postedAt:nowStamp(), sample:true
      });
      logAudit('POST_MEETING', meetingId+' on '+dateStr+' — '+newMembers.length+'/'+newMembers.length+' present, total collection '+rupee(totalCollection));
    }

    DB.settings.sampleDataLoaded = true;
    logAudit('LOAD_SAMPLE','Complete Sample Data generated (2025-04-01 to '+todayStr()+')');
  } finally {
    SAMPLE_MODE = false;
  }
}
function loadCompleteSampleData(){
  if(DB.settings.sampleDataLoaded){ alert('Complete Sample Data is already loaded. Use "Clear Sample Data" first if you want to regenerate it.'); return; }
  if(!confirm('This will add a fully-filled sample SHG — 15 members, monthly meetings with agenda from 1-Apr-2025, savings, member loans, a Revolving Fund receipt, a CIF tranche and a Term Loan + Cash Credit facility — clearly tagged as SAMPLE and independent of Demo Data. Continue?')) return;
  seedCompleteSampleData();
  flash('ok','Complete Sample Data loaded — every record is tagged internally and can be removed cleanly any time with "Clear Sample Data" in Backup & Restore. Use "Download Sample Data (.json)" there to keep a copy, or to re-import it later for verification.');
  render();
}
function clearSampleData(){
  if(!DB.settings.sampleDataLoaded && !DB.members.some(m=>m.sample)){ alert('No Complete Sample Data is currently loaded.'); return; }
  if(!confirm('Remove all Complete Sample Data records? Your real SHG data (if any) and any separately-loaded Demo Data will not be touched.')) return;
  DB.members = DB.members.filter(m=>!m.sample);
  DB.loans = DB.loans.filter(l=>!l.sample);
  DB.meetings = DB.meetings.filter(mt=>!mt.sample);
  DB.cif = DB.cif.filter(c=>!c.sample);
  DB.revolvingFund = DB.revolvingFund.filter(r=>!r.sample);
  DB.bankLoans = DB.bankLoans.filter(b=>!b.sample);
  DB.transactions = DB.transactions.filter(t=>!t.sample);
  if(DB.settings.sampleProfileApplied){
    Object.assign(DB.profile, {name:'', shgId:'', state:'', district:'', block:'', gp:'', village:'', voClf:'',
      formationDate:'', president:'', secretary:'', treasurer:'', contact:''});
    DB.settings.sampleProfileApplied = false;
  }
  if(DB.settings.sampleBankApplied){
    DB.profile.banks = DB.profile.banks.filter(b=>b.accno!=='38921456700');
    DB.settings.sampleBankApplied = false;
  }
  if(DB.settings.sampleOpeningApplied){
    DB.settings.openingCash = 0; DB.settings.openingBank = 0; DB.settings.openingDate = '';
    DB.settings.sampleOpeningApplied = false;
  }
  DB.settings.sampleDataLoaded = false;
  logAudit('CLEAR_SAMPLE','All Complete Sample Data records removed');
  flash('ok','Complete Sample Data cleared.');
  ROUTE='dashboard'; render();
}
// Downloads exactly the sample-tagged subset of records, in the same shape importMergeJSON()
// expects — so after clearing Complete Sample Data from the app, this file can be brought back
// in via "Import / Upload Additional Data (Merge)" in Backup & Restore, purely for verification/
// learning, without needing to click "Load Complete Sample Data" again.
function downloadSampleDataJSON(){
  if(!DB.members.some(m=>m.sample)){ alert('No Complete Sample Data is currently loaded — nothing to download.'); return; }
  const data = {
    members: DB.members.filter(m=>m.sample),
    loans: DB.loans.filter(l=>l.sample),
    meetings: DB.meetings.filter(mt=>mt.sample),
    cif: DB.cif.filter(c=>c.sample),
    revolvingFund: DB.revolvingFund.filter(r=>r.sample),
    bankLoans: DB.bankLoans.filter(b=>b.sample),
    transactions: DB.transactions.filter(t=>t.sample),
    expenseCategories: DB.expenseCategories.slice()
  };
  downloadFile('shg_complete_sample_data_'+todayStr()+'.json', JSON.stringify(data,null,2), 'application/json');
  logAudit('SAMPLE_DATA_EXPORT','Complete Sample Data downloaded for records/re-import');
}

/* ============================================================ INIT ============================================================ */
// Last-resort safety net: every user-triggered action already has its own try/catch (each form
// submit / button handler catches its own errors, flashes a message and re-renders), but this
// single-file app has many small onclick="..." handlers, and a bug in any one of them — or a
// rejected Promise anywhere — would otherwise surface as a silently frozen or blank screen with
// no way back except losing whatever was on screen by reloading. These two handlers catch
// anything that slips through, tell the user plainly instead of going silent, and try to recover
// the current screen rather than leaving it dead. A small re-entrancy guard stops this from
// looping forever if the recovery render() itself throws.
let HANDLING_GLOBAL_ERROR = false;
function handleUncaughtError(err){
  console.error('Unhandled error', err);
  if(HANDLING_GLOBAL_ERROR) return; // avoid looping if recovery itself fails
  HANDLING_GLOBAL_ERROR = true;
  try{
    flash('error', 'Something went wrong and was stopped before it could cause further problems: ' + ((err&&err.message)||err||'unknown error') + '. Nothing you had entered on this screen was saved by this action — please check and redo it if needed.');
    render();
  }catch(e2){ console.error('Recovery render also failed', e2); }
  finally{ HANDLING_GLOBAL_ERROR = false; }
}
window.addEventListener('error', function(ev){ handleUncaughtError(ev && ev.error || (ev&&ev.message)); });
window.addEventListener('unhandledrejection', function(ev){ handleUncaughtError(ev && ev.reason); });
loadDB();
if(location.hash) ROUTE = location.hash.replace('#','')||'dashboard';
window.addEventListener('hashchange', ()=>{ ROUTE = location.hash.replace('#','')||'dashboard'; render(); });
if(!DB.members.length && !DB.settings.autoSeeded){
  // First run on this device: fill and keep sample demo data automatically so the app is never empty.
  seedDemoDataCore();
  DB.settings.autoSeeded = true;
}
render();
window.loadDemoData = loadDemoData;
window.clearDemoData = clearDemoData;
