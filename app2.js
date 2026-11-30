/* ============================================================ SAVINGS */
function viewSavings(){
  let html = `<div class="section-title"><h2>Members Savings</h2></div>`;
  const rows = activeMembers().map(m=>{
    const {dr,cr} = ledgerMovement('MEMBER_SAVINGS',{memberId:m.id});
    return [m.id, esc(m.name), rightCell(rupee(cr)), rightCell(rupee(dr)), rightCell(rupee(memberSavingsBalance(m.id)))];
  });
  const totalSav = activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0);
  html += `<div class="grid cols3">${stat('Total Members Saving', activeMembers().filter(m=>memberSavingsBalance(m.id)>0).length)}${stat('Total SHG Savings', rupee(totalSav))}${stat('Avg. Savings / Member', rupee(activeMembers().length?totalSav/activeMembers().length:0))}</div>`;
  html += `<div class="card">${tbl(['ID','Member','Total Saved','Withdrawn','Closing Balance'], rows)}</div>`;
  html += `<div class="card"><h3>Record a Standalone Savings / Withdrawal Entry</h3>
  <form onsubmit="return postSavingsEntry(event)">
    <div class="row">
      <div class="field"><label>Member</label><select name="memberId" required>${activeMembers().map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Type</label><select name="dir"><option value="in">Savings Deposit</option><option value="out">Savings Withdrawal</option></select></div>
      <div class="field"><label>Amount ₹</label><input type="number" min="0.01" step="0.01" name="amount" required></div>
      <div class="field"><label>Cash / Bank</label><select name="mode">${paymentModeOptionsHTML('CASH')}</select></div>
    </div>
    <button class="btn" type="submit">Post Entry</button>
  </form></div>`;
  return html;
}
function postSavingsEntry(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const dir = f.get('dir'), {code:mode, bankLoanId}=parseFundMode(f.get('mode')), amount=f.get('amount'), memberId=f.get('memberId'), date=f.get('date');
    if(dir==='in') postTxn({date,type:'Savings',debit:mode,credit:'MEMBER_SAVINGS',amount,memberId,bankLoanId,narration:'Savings deposit — '+memberName(memberId)});
    else{
      postTxn({date,type:'Savings Withdrawal',debit:'MEMBER_SAVINGS',credit:mode,amount,memberId,bankLoanId,narration:'Savings withdrawal — '+memberName(memberId)});
      if(bankLoanId) touchBankLoanDueDate(bankLoanId, date); // paid out by drawing on a CC/TL facility
    }
    flash('ok','Savings entry posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}

/* ============================================================ LOANS */
function viewLoans(){
  let html = `<div class="section-title"><h2>Members Loan</h2><button class="btn" onclick="loanForm()">+ New Loan</button></div>`;
  if(!DB.loans.length){ html += `<div class="card"><div class="empty">No loans issued yet.</div></div>`; return html; }

  // --- Member Loan Summary: one member can hold several independent loans (item 15) ---
  const memberIds = Array.from(new Set(DB.loans.map(l=>l.memberId)));
  const summaryRows = memberIds.map(mid=>{
    const loans = DB.loans.filter(l=>l.memberId===mid && l.status!=='Closed');
    if(!loans.length) return null;
    const dues = memberDueInfos(mid, todayStr());
    const totalOS = loans.reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
    const totalDue = dues.reduce((s,d)=>s+d.totalDue,0);
    const arrears = dues.reduce((s,d)=>s+d.arrears,0);
    return [esc(memberName(mid)), loans.length, rightCell(rupee(totalOS)), rightCell(totalDue>0.5?rupee(totalDue):'—'),
      rightCell(arrears>0.5?rupee(arrears):'—'), `<button class="btn small secondary" onclick="viewMemberLoans('${mid}')">View Loans</button>`];
  }).filter(Boolean);
  html += `<div class="card"><h3>Member Loan Summary</h3>${summaryRows.length ? tbl(['Member','Active Loans','Total Loan O/S','Total Due','Arrears',''], summaryRows) : `<div class="empty">No members with active loans.</div>`}</div>`;

  // --- Full Loan Register with filter ---
  const filter = window.__loansFilter || 'all';
  html += `<div class="card"><div class="section-title" style="margin-bottom:8px"><h3>Loan Register</h3>
    <select id="loansFilterSel" onchange="window.__loansFilter=this.value; render();" style="max-width:200px">
      <option value="all" ${filter==='all'?'selected':''}>All</option>
      <option value="active" ${filter==='active'?'selected':''}>Active</option>
      <option value="overdue" ${filter==='overdue'?'selected':''}>Overdue</option>
      <option value="closure" ${filter==='closure'?'selected':''}>Eligible for Closure</option>
      <option value="closed" ${filter==='closed'?'selected':''}>Closed</option>
    </select></div>`;
  let loans = DB.loans.slice().reverse();
  if(filter==='active') loans = loans.filter(l=>l.status!=='Closed');
  if(filter==='closed') loans = loans.filter(l=>l.status==='Closed');
  if(filter==='overdue') loans = loans.filter(l=>l.status!=='Closed' && l.nextDueDate && l.nextDueDate<todayStr());
  if(filter==='closure') loans = loans.filter(l=>loanEligibleForClosure(l));
  html += tbl(['Loan ID','Member','Purpose','Principal','Rate %','O/S Principal','Next Due','Status',''],
    loans.map(l=>{
      const os = loanOutstanding(l.id).principal;
      const overdue = l.status!=='Closed' && l.nextDueDate && l.nextDueDate<todayStr();
      const eligibleForClosure = loanEligibleForClosure(l);
      return [l.id, esc(memberName(l.memberId)), esc(l.purpose), rightCell(rupee(l.principal)), l.interestRate+'%',
        rightCell(rupee(os)), fmtDate(l.nextDueDate),
        eligibleForClosure ? badge('Eligible for Closure','amber') : (overdue?badge('Overdue','red'):badge(l.status,l.status==='Closed'?'grey':'green')),
        `<button class="btn small secondary" onclick="viewLoanSchedule('${l.id}')">Schedule</button> `+
        `<button class="btn small secondary" onclick="viewLoanEMIReference('${l.id}')">EMI Reference</button> `+
        `<button class="btn small secondary" onclick="viewLoanAppropriationStatement('${l.id}')">Appropriation Statement</button> `+
        (eligibleForClosure ? `<button class="btn small secondary" onclick="closeLoan('${l.id}')">Mark Closed</button>` : '')
      ];
    }));
  html += `</div>`;
  return html;
}
function viewMemberLoans(memberId){
  const loans = DB.loans.filter(l=>l.memberId===memberId && l.status!=='Closed');
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Loans — ${esc(memberName(memberId))}</h3>
    ${tbl(['Loan ID','Purpose','Principal','O/S','Next Due','Status',''],
      loans.map(l=>{
        const os = loanOutstanding(l.id).principal;
        const eligibleForClosure = loanEligibleForClosure(l);
        return [l.id, esc(l.purpose), rightCell(rupee(l.principal)), rightCell(rupee(os)), fmtDate(l.nextDueDate),
          eligibleForClosure?badge('Eligible for Closure','amber'):badge('Active','green'),
          `<button class="btn small secondary" onclick="closeModal();viewLoanSchedule('${l.id}')">Schedule</button> `+
          `<button class="btn small secondary" onclick="closeModal();viewLoanEMIReference('${l.id}')">EMI Reference</button>`];
      }))}`);
}
function viewLoanSchedule(loanId){
  const loan = DB.loans.find(l=>l.id===loanId); if(!loan) return;
  const sched = generateLoanSchedule(loanId);
  const os = loanOutstanding(loanId);
  const statusColor = s=> s==='Paid' ? 'green' : (s==='Due' ? 'grey' : (s.includes('Overdue') ? 'red' : 'amber'));
  let html = `<button class="close" onclick="closeModal()">×</button><h3>Repayment Schedule — ${esc(memberName(loan.memberId))}</h3>
  <p class="hint">Loan ${loan.id} · Principal ${rupee(loan.principal)} · ${loan.interestRate}% p.a. (${loan.interestMethod==='reducing'?'reducing balance':'flat'}) · ${loan.instalments} instalments<br>
  Outstanding principal: <b>${rupee(os.principal)}</b> · Interest received to date: <b>${rupee(os.interestPaid)}</b></p>
  ${tbl(['#','Due Date','Principal Due','Interest Due','Total Due','Principal Paid','Interest Paid','Balance','Status'],
    sched.map(s=>[s.inst, fmtDate(s.dueDate), rightCell(rupee(s.principalDue)), rightCell(rupee(s.interestDue)), rightCell(rupee(s.totalDue)),
      rightCell(rupee(s.principalPaid)), rightCell(rupee(s.interestPaid)), rightCell(rupee(s.balance)), badge(s.status, statusColor(s.status))]))}
  <p class="hint" style="margin-top:8px">This schedule is calculated transparently from the loan's own terms and reconciled against actual repayments posted against this loan — it is never a separate, independently-maintained figure.</p>
  <button class="btn secondary small" style="margin-top:8px" onclick="shareLoanSchedule('${loan.id}')">Share</button>
  <button class="btn secondary small" style="margin-top:8px" onclick="viewLoanEMIReference('${loan.id}')">EMI Reference (for comparison)</button>
  <button class="btn secondary small" style="margin-top:8px" onclick="closeModal();viewLoanAppropriationStatement('${loan.id}')">Appropriation Statement</button>`;
  openModal(html);
}
function shareLoanSchedule(loanId){
  const loan = DB.loans.find(l=>l.id===loanId); if(!loan) return;
  const sched = generateLoanSchedule(loanId);
  const os = loanOutstanding(loanId);
  const lines = [(DB.profile.name||'SHG')+' — Loan Repayment Schedule', 'Loan '+loan.id+' — '+esc(memberName(loan.memberId)),
    'Principal '+rupee(loan.principal)+' · '+loan.interestRate+'% p.a. ('+(loan.interestMethod==='reducing'?'reducing balance':'flat')+') · '+loan.instalments+' instalments',
    'Outstanding principal: '+rupee(os.principal), ''];
  sched.forEach(s=>lines.push('#'+s.inst+' due '+fmtDate(s.dueDate)+': Principal '+rupee(s.principalDue)+' + Interest '+rupee(s.interestDue)+' — Paid '+rupee(s.principalPaid+s.interestPaid)+' — '+s.status));
  shareText('Loan Schedule — '+loan.id, lines.join('\n'));
}
// Appropriation Statement — a shareable/printable record of how a member loan was granted,
// generated when the loan is disbursed (saveLoan()) and available on demand afterwards
// (Loan Register / Schedule screens). "Appropriation" here means how the sanctioned amount has
// been appropriated/disbursed — principal, terms and the mode/date it was paid out — so the
// member (and the SHG's own file) has a clear, shareable record of exactly what was granted.
function loanAppropriationLines(loanId){
  const loan = DB.loans.find(l=>l.id===loanId); if(!loan) return [];
  const periodsPerYear = loan.frequency==='Weekly'?52:(loan.frequency==='Fortnightly'?26:12);
  const emi = computeEMI(loan.principal, loan.interestRate, loan.instalments, periodsPerYear);
  return [(DB.profile.name||'SHG')+' — Loan Appropriation Statement', '',
    'Loan ID: '+loan.id, 'Member: '+memberName(loan.memberId), 'Purpose: '+(loan.purpose||'—'), '',
    'Sanction Date: '+fmtDate(loan.sanctionDate), 'Disbursement Date: '+fmtDate(loan.disbursementDate),
    'Amount Sanctioned & Disbursed: '+rupee(loan.principal), 'Disbursed Via: '+accountLabel(loan.mode||'CASH'), '',
    'Interest Rate: '+loan.interestRate+'% p.a. ('+(loan.interestMethod==='reducing'?'Reducing Balance':'Flat')+')',
    'Repayment: '+loan.instalments+' '+loan.frequency+' instalments (equal-principal + interest)',
    'Reference EMI (if repaid as equal instalments): '+rupee(emi)+' per '+loan.frequency.toLowerCase()+' instalment', '',
    'This statement confirms the above amount has been appropriated/disbursed to the member on the terms shown. Actual instalments may be deposited as per the member\'s convenience each meeting.'];
}
function viewLoanAppropriationStatement(loanId){
  const loan = DB.loans.find(l=>l.id===loanId); if(!loan) return;
  const lines = loanAppropriationLines(loanId);
  window.__loanAppropriationShareText = lines.join('\n');
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Loan Appropriation Statement</h3>
    <div class="card" style="white-space:pre-wrap;font-family:var(--mono);font-size:12.5px">${esc(lines.join('\n'))}</div>
    <button class="btn secondary small" style="margin-top:8px" onclick="shareLoanAppropriationStatement()">Share (WhatsApp/Email)</button>
    <button class="btn secondary small" style="margin-top:8px" onclick="window.print()">🖨 Print</button>`);
}
function shareLoanAppropriationStatement(){ shareText('Loan Appropriation Statement', window.__loanAppropriationShareText||'Not generated yet.'); }
// Loan Purpose — an editable dropdown rather than a bare free-text box: a small set of common
// DAY-NRLM loan purposes is always offered, PLUS every distinct purpose already typed for any
// loan in this SHG's own history (so once a member/animator types a new purpose and the loan is
// posted, that purpose is immediately available to pick from everywhere else this dropdown
// appears — Meeting new-loan step and the standalone New Loan form alike). Still a plain text
// input underneath (via <input list>), so a genuinely new purpose can always be typed instead.
const LOAN_PURPOSE_DEFAULTS = ['Agriculture / Farm Inputs','Petty Business / Trade','Dairy / Livestock','Cottage Industry / Handicraft','Emergency / Medical','Education','Consumption / Household Need','House Repair','Others'];
function loanPurposeOptions(){
  const used = DB.loans.map(l=>(l.purpose||'').trim()).filter(Boolean);
  const all = LOAN_PURPOSE_DEFAULTS.concat(used);
  const seen = {}; const out = [];
  all.forEach(p=>{ const k=p.toLowerCase(); if(!seen[k]){ seen[k]=true; out.push(p); } });
  return out;
}
function loanPurposeDatalistHTML(id){
  return `<datalist id="${id}">${loanPurposeOptions().map(p=>`<option value="${esc(p)}">`).join('')}</datalist>`;
}
function loanForm(){
  if(!activeMembers().length){ flash('error','Add a member first.'); render(); return; }
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>New Loan</h3>
  <p class="hint">A member may hold more than one loan at a time (e.g. a business loan and an emergency loan) — each gets its own Loan ID and is tracked, repaid and reported independently.</p>
  <form onsubmit="return saveLoan(event)">
    <div class="row">
      <div class="field"><label>Member *</label><select name="memberId" required>${activeMembers().map(m=>{
        const n = DB.loans.filter(l=>l.memberId===m.id && l.status!=='Closed').length;
        return `<option value="${m.id}">${esc(m.name)}${n?' ('+n+' existing loan'+(n>1?'s':'')+')':''}</option>`;
      }).join('')}</select></div>
      <div class="field"><label>Purpose</label><input name="purpose" list="loanPurposeList" placeholder="Pick or type a purpose" autocomplete="off">${loanPurposeDatalistHTML('loanPurposeList')}</div>
    </div>
    <div class="row">
      <div class="field"><label>Sanction Date</label><input type="date" name="sanctionDate" value="${todayStr()}"></div>
      <div class="field"><label>Disbursement Date</label><input type="date" name="disbursementDate" value="${todayStr()}"></div>
      <div class="field"><label>Cash / Bank Out</label><select name="mode">${paymentModeOptionsHTML('CASH')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Principal ₹ *</label><input type="number" min="1" step="0.01" name="principal" id="loanPrincipalInput" required oninput="updateLoanEMIPreview()"></div>
      <div class="field"><label>Interest Rate % p.a.</label><input type="number" min="0" step="0.01" name="interestRate" id="loanRateInput" value="12" oninput="updateLoanEMIPreview()"></div>
      <div class="field"><label>Instalments</label><input type="number" min="1" step="1" name="instalments" id="loanInstalmentsInput" value="12" oninput="updateLoanEMIPreview()"></div>
    </div>
    <div class="row">
      <div class="field"><label>Repayment Frequency</label><select name="frequency" id="loanFrequencySelect" onchange="updateLoanEMIPreview()"><option>Monthly</option><option>Fortnightly</option><option>Weekly</option></select></div>
      <div class="field"><label>Interest Method</label><input type="hidden" name="interestMethod" id="loanMethodSelect" value="reducing"><input type="text" value="Reducing Balance" disabled style="background:var(--bg-2)"></div>
    </div>
    <div class="hint">This is a configurable local default (12% p.a., 12 instalments) — not a prescribed official rule. Change it to match your SHG's actual terms or your SRLM's rule if one applies. Interest is always on the <b>Reducing Balance</b> method — charged only on the principal actually outstanding, never a flat rate on the original amount.</div>
    <div id="loanEMIPreview" class="msg info" style="margin-top:8px;display:none"></div>
    <button class="btn" style="margin-top:8px" type="submit">Disburse Loan</button>
  </form>`);
  updateLoanEMIPreview();
}
// Live "what would the EMI be" preview shown WHILE filling in the New Loan form, so the member/
// animator can see the instalment amount before committing and adjust Principal/Rate/Instalments
// to something the member can actually afford — purely informational (reads the in-progress form
// fields, never touches DB) and reuses the same reference-only computeEMI()/generateEMIReference-
// Schedule() as the EMI Reference screens on an already-saved loan. The loan itself is still
// actually disbursed and tracked on the equal-principal flat/reducing basis chosen above; this
// preview never changes what saveLoan() posts.
function updateLoanEMIPreview(){
  const el = document.getElementById('loanEMIPreview'); if(!el) return;
  const pEl = document.getElementById('loanPrincipalInput'), rEl = document.getElementById('loanRateInput'),
        nEl = document.getElementById('loanInstalmentsInput'), fEl = document.getElementById('loanFrequencySelect'),
        mEl = document.getElementById('loanMethodSelect');
  const p = parseFloat(pEl && pEl.value)||0, r = parseFloat(rEl && rEl.value)||0, n = parseInt(nEl && nEl.value)||0;
  const freq = (fEl && fEl.value) || 'Monthly'; const method = (mEl && mEl.value)||'reducing';
  if(!p || !n){ el.style.display='none'; el.innerHTML=''; return; }
  const periodsPerYear = freq==='Weekly'?52:(freq==='Fortnightly'?26:12);
  const emi = computeEMI(p, r, n, periodsPerYear);
  const rows = generateEMIReferenceSchedule(p, r, n, freq, todayStr());
  const totalInterest = Math.round(rows.reduce((s,x)=>s+x.interestComponent,0)*100)/100;
  el.style.display = '';
  el.innerHTML = `If repaid as an <b>equal instalment (EMI)</b> of <b>${rupee(emi)}</b> per ${esc(freq.toLowerCase())} instalment, total interest ≈ ${rupee(totalInterest)}, total payable ≈ ${rupee(Math.round((p+totalInterest)*100)/100)}. <span style="color:var(--muted)">Shown for reference so you can adjust Principal/Rate/Instalments to what the member can comfortably pay — this loan will actually be tracked as equal-principal + reducing-balance interest, and she may still deposit as per her convenience each meeting.</span>`;
}
function saveLoan(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const data = Object.fromEntries(f.entries());
    const {code:mode, bankLoanId} = parseFundMode(data.mode);
    const loan = { id: nextId('LOAN'), memberId:data.memberId, purpose:data.purpose,
      sanctionDate:data.sanctionDate, disbursementDate:data.disbursementDate, mode,
      principal: parseFloat(data.principal), interestRate: parseFloat(data.interestRate)||0,
      instalments: parseInt(data.instalments)||12, frequency: data.frequency||'Monthly', interestMethod: 'reducing',
      status:'Active', nextDueDate: addPeriod(data.disbursementDate,1,data.frequency||'Monthly') };
    // Post the disbursement FIRST, and only add the loan record once it has actually succeeded.
    // postTxn() can throw for several good reasons (not enough cash in hand, a closed period, an
    // invalid account) — if the loan record were added before that, a refused disbursement would
    // still leave a loan sitting in the Loan Register with a principal the ledger never actually
    // received, which is exactly what used to make the Loan Register and the Loan Ledger silently
    // disagree with each other, surfacing only much later in Data Quality Check.
    postTxn({date:data.disbursementDate,type:'Disbursement',debit:'MEMBER_LOANS',credit:mode,amount:loan.principal,memberId:loan.memberId,loanId:loan.id,bankLoanId,narration:'Loan disbursed — '+memberName(loan.memberId)});
    if(bankLoanId) touchBankLoanDueDate(bankLoanId, data.disbursementDate); // disbursed by drawing on a CC/TL facility
    DB.loans.push(loan);
    logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+memberName(loan.memberId)+' — '+rupee(loan.principal));
    closeModal(); flash('ok','Loan disbursed.'); render();
    viewLoanAppropriationStatement(loan.id);
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
// A loan becomes eligible for closure only once BOTH principal and interest across its whole
// schedule are settled — never on principal alone, so an authorised interest balance can't be
// silently dropped by closing the loan.
function loanEligibleForClosure(loan){
  if(loan.status==='Closed') return false;
  return generateLoanSchedule(loan.id).every(s=>s.status==='Paid');
}
function closeLoan(id){
  const l = DB.loans.find(x=>x.id===id); if(!l) return;
  if(!loanEligibleForClosure(l)){ flash('error','This loan still has principal or interest outstanding and cannot be closed yet.'); render(); return; }
  l.status='Closed'; logAudit('CLOSE_LOAN', id+' marked closed'); flash('ok','Loan marked closed.'); render();
}
// Whole calendar days between two YYYY-MM-DD dates (b-a). Used only for pro-rating a PARTIAL
// period's interest on foreclosure — every other date calculation in this app works in whole
// instalment periods (addPeriod), never raw days, and that is left exactly as it is.
function daysBetween(a,b){
  return Math.round((new Date(b+'T00:00:00').getTime()-new Date(a+'T00:00:00').getTime())/86400000);
}
// ---------------------------------------------------------------------------------------------
// Pre-closure / Foreclosure quote — Member Loans & CIF.
// A member (or the SHG, for a CIF tranche) may want to close a loan before its full schedule
// runs out — either exactly on a due date or between two due dates — and interest must be
// charged only up to that ACTUAL closure date, never a full remaining instalment's worth and
// never a flat-interest figure computed for the original full tenor. This is deliberately a
// pure, read-only quote calculator: it never posts anything or touches DB.loans/DB.cif on its
// own — only the Meeting posting flow (for loans) / CIF Repayment flow (for CIF), after the
// user reviews and confirms, actually acts on this figure.
//   Total interest due on closure = (a) any already-fallen-due, still-unpaid instalment
//   interest (arrears + current instalment, exactly as the ordinary schedule already tracks),
//   PLUS (b) interest for the partial period since the last due date (or disbursement, if no
//   instalment has fallen due yet) up to the closure date, pro-rated by ACTUAL elapsed days
//   within that period and charged on the CURRENT outstanding principal — never on the original
//   principal, and never assuming the whole period's interest is owed just because part of it
//   has elapsed. This applies uniformly to both flat and reducing-balance loans/CIF tranches:
//   once a loan is being foreclosed, what is actually owed is real interest for real time held.
function computeLoanForeclosure(loanId, asOfDate){
  const loan = DB.loans.find(l=>l.id===loanId);
  if(!loan) return null;
  asOfDate = asOfDate || todayStr();
  // Outstanding AS OF the closure date, never today's live outstanding — a backdated foreclosure
  // must never pick up a later repayment's effect, and must never use today's balance by mistake.
  const principal = Math.max(0, loanOutstandingAsOf(loanId, asOfDate));
  const sched = generateLoanSchedule(loanId, asOfDate);
  const dueRows = sched.filter(s=>s.dueDate<=asOfDate);
  const interestAlreadyDue = Math.round(dueRows.reduce((s,r)=>s+Math.max(0,r.interestDue-r.interestPaid),0)*100)/100;
  const freq = loan.frequency||'Monthly';
  const periodsPerYear = freq==='Weekly'?52:(freq==='Fortnightly'?26:12);
  const periodStart = dueRows.length ? dueRows[dueRows.length-1].dueDate : loan.disbursementDate;
  const periodEnd = addPeriod(periodStart, 1, freq);
  const daysInPeriod = Math.max(1, daysBetween(periodStart, periodEnd));
  const daysElapsed = Math.max(0, Math.min(daysInPeriod, daysBetween(periodStart, asOfDate)));
  const fraction = daysElapsed/daysInPeriod;
  const proRatedInterest = Math.round(principal*(loan.interestRate||0)/100/periodsPerYear*fraction*100)/100;
  const totalInterest = Math.round((interestAlreadyDue+proRatedInterest)*100)/100;
  return { loanId, asOfDate, principal, interestAlreadyDue, proRatedInterest, totalInterest,
    totalAmount: Math.round((principal+totalInterest)*100)/100 };
}
function computeCIFForeclosure(cifId, asOfDate){
  const c = DB.cif.find(x=>x.id===cifId);
  if(!c) return null;
  asOfDate = asOfDate || todayStr();
  const principal = Math.max(0, cifTrancheOutstanding(cifId));
  const sched = generateCIFSchedule(cifId, asOfDate);
  const dueRows = sched.filter(s=>s.dueDate<=asOfDate);
  const interestAlreadyDue = Math.round(dueRows.reduce((s,r)=>s+Math.max(0,r.interestDue-r.interestPaid),0)*100)/100;
  const freq = c.frequency||'Monthly';
  const periodsPerYear = freq==='Weekly'?52:(freq==='Fortnightly'?26:12);
  const periodStart = dueRows.length ? dueRows[dueRows.length-1].dueDate : c.date;
  const periodEnd = addPeriod(periodStart, 1, freq);
  const daysInPeriod = Math.max(1, daysBetween(periodStart, periodEnd));
  const daysElapsed = Math.max(0, Math.min(daysInPeriod, daysBetween(periodStart, asOfDate)));
  const fraction = daysElapsed/daysInPeriod;
  const proRatedInterest = Math.round(principal*(c.rate||0)/100/periodsPerYear*fraction*100)/100;
  const totalInterest = Math.round((interestAlreadyDue+proRatedInterest)*100)/100;
  return { cifId, asOfDate, principal, interestAlreadyDue, proRatedInterest, totalInterest,
    totalAmount: Math.round((principal+totalInterest)*100)/100 };
}

/* ============================================================ CIF */
/* ============================================================ CIF (treated as a loan the SHG owes to VO/CLF/NRLM) */
// CIF now behaves like Member Loans and Bank Loan to SHG: each receipt is its own tranche with
// its own interest rate, monthly schedule, and repayment record — never one blended figure.
// Interest is shown monthly in the schedule for planning, but — consistent with every other
// loan in this app — is only posted to the books when actually paid (cash basis), never accrued
// in advance. This reuses the same accounting shape as Bank Loan to SHG (Dr liability + Dr
// Interest Expense / Cr Cash-Bank-UPI on repayment) rather than inventing a new one.
function generateCIFSchedule(cifId, asOfDate){
  asOfDate = asOfDate || todayStr();
  const c = DB.cif.find(x=>x.id===cifId);
  if(!c || !c.amount || !c.date || isNaN(new Date(c.date+'T00:00:00').getTime())) return [];
  const n = Math.max(1, c.period||1);
  const method = c.interestMethod || 'reducing';
  const principalPerInst = Math.round((c.amount/n)*100)/100;
  const freq = c.frequency || 'Monthly';
  // Flat interest must be pro-rated by the CIF tranche's ACTUAL repayment frequency, never assumed
  // to be monthly — n instalments at a Weekly frequency span n/52 of a year, not n/12. Mirrors
  // generateLoanSchedule()'s member-loan calculation exactly, so the same fix applies here too.
  const periodsPerYear = freq==='Weekly' ? 52 : (freq==='Fortnightly' ? 26 : 12);
  const totalFlatInterest = Math.round(c.amount*(c.rate||0)/100 * (n/periodsPerYear)*100)/100;
  const repayTx = DB.transactions.filter(t=>t.cifId===cifId && !t.reversed && !t.reversalOf && t.debit==='CIF').sort((a,b)=>a.date<b.date?-1:1);
  const interestTx = DB.transactions.filter(t=>t.cifId===cifId && !t.reversed && !t.reversalOf && t.debit==='INTEREST_EXPENSE').sort((a,b)=>a.date<b.date?-1:1);
  let principalPool = repayTx.reduce((s,t)=>s+t.amount,0);
  let interestPool = interestTx.reduce((s,t)=>s+t.amount,0);
  let runningOutstanding = c.amount;
  const schedule = [];
  for(let i=1;i<=n;i++){
    const dueDate = addPeriod(c.date, i, freq);
    const principalDue = (i===n) ? Math.round((c.amount - principalPerInst*(n-1))*100)/100 : principalPerInst;
    const interestDue = method==='reducing'
      ? Math.round(runningOutstanding*(c.rate||0)/100/periodsPerYear*100)/100
      : Math.round((totalFlatInterest/n)*100)/100;
    const principalPaid = Math.min(principalDue, Math.max(0,principalPool));
    const interestPaid = Math.min(interestDue, Math.max(0,interestPool));
    principalPool -= principalPaid; interestPool -= interestPaid;
    runningOutstanding = Math.max(0, runningOutstanding - principalDue);
    let status;
    const fullyPaid = principalPaid>=principalDue-0.5 && interestPaid>=interestDue-0.5;
    const partiallyPaid = (principalPaid>0 || interestPaid>0) && !fullyPaid;
    if(fullyPaid) status='Paid';
    else if(partiallyPaid) status = (dueDate<asOfDate ? 'Partially Paid (Overdue)' : 'Partially Paid');
    else status = (dueDate<asOfDate ? 'Overdue' : 'Due');
    schedule.push({inst:i, dueDate, principalDue, interestDue, totalDue:Math.round((principalDue+interestDue)*100)/100,
      principalPaid, interestPaid, balance: Math.round(((principalDue-principalPaid)+(interestDue-interestPaid))*100)/100, status});
  }
  return schedule;
}
// Tranche-wise outstanding. Transactions posted before CIF became tranche-tagged have no
// cifId, so for the common case of a single historical CIF receipt (nothing to disambiguate)
// this falls back to the whole-account balance rather than showing a misleading zero; with
// more than one tranche, only cifId-tagged activity (everything from this point on) is used.
function cifTrancheOutstanding(cifId){
  if(DB.cif.length===1) return Math.max(0, accountBalance('CIF'));
  return Math.max(0, accountBalance('CIF',{cifId}));
}
// Aggregate across every CIF tranche — still used by Dashboard, LokOS export and the Balance
// Sheet, which don't need a tranche-wise breakdown. Thin wrapper only; no separate calculation.
function cifOutstanding(){ return accountBalance('CIF'); }
function cifInterestPaidTotal(cifId){ return Math.max(0, accountBalance('INTEREST_EXPENSE',{cifId})); }
function cifEligibleForClosure(c){ return c.status!=='Closed' && cifTrancheOutstanding(c.id)<=0.5; }

function viewCIF(){
  let html = `<div class="section-title"><h2>CIF Management</h2><button class="btn" onclick="cifForm()">+ Record CIF Received</button></div>`;
  html += `<div class="msg info">CIF is treated as a loan the SHG owes to VO/CLF/NRLM — each receipt has its own interest rate and monthly schedule, and repayments (principal + interest) are recorded against that specific tranche, just like Member Loans.</div>`;
  const totalInterestPaid = DB.cif.reduce((s,c)=>s+cifInterestPaidTotal(c.id),0);
  html += `<div class="grid cols3">${stat('Total CIF Received', rupee(DB.cif.reduce((s,c)=>s+(c.amount||0),0)))}${stat('CIF Outstanding (Liability)', rupee(cifOutstanding()))}${stat('Total Interest Paid on CIF', rupee(totalInterestPaid))}</div>`;
  if(!DB.cif.length){ html += `<div class="card"><div class="empty">No CIF recorded yet.</div></div>`; return html; }
  html += `<div class="card">${tbl(['CIF ID','Date','Source','Amount','Rate %','Instalments','Frequency','Received Into','Outstanding','Status',''],
    DB.cif.map(c=>{
      const os = cifTrancheOutstanding(c.id);
      const eligible = cifEligibleForClosure(c);
      return [c.id, fmtDate(c.date), esc(c.source), rightCell(rupee(c.amount)), c.rate+'%', c.period, esc(c.frequency||'Monthly'), esc(c.bank),
        rightCell(rupee(os)), eligible?badge('Eligible for Closure','amber'):badge(c.status,c.status==='Closed'?'grey':'green'),
        `<button class="btn small secondary" onclick="viewCIFSchedule('${c.id}')">Schedule</button> `+
        `<button class="btn small secondary" onclick="viewCIFEMIReference('${c.id}')">EMI Reference</button> `+
        `<button class="btn small secondary" onclick="viewCIFAppropriationStatement('${c.id}')">Appropriation Statement</button> `+
        (c.status!=='Closed' ? `<button class="btn small secondary" onclick="cifRepaymentForm('${c.id}')">Repay</button> `:'')+
        (c.status!=='Closed' && os>0.5 ? `<button class="btn small secondary" onclick="cifForeclosureForm('${c.id}')">Foreclose</button>`:'')+
        (eligible ? ` <button class="btn small secondary" onclick="closeCIF('${c.id}')">Mark Closed</button>` : '')
      ];
    }))}</div>`;
  return html;
}
function viewCIFSchedule(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  const sched = generateCIFSchedule(cifId);
  const os = cifTrancheOutstanding(cifId);
  const statusColor = s=> s==='Paid' ? 'green' : (s==='Due' ? 'grey' : (s.includes('Overdue') ? 'red' : 'amber'));
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>CIF Repayment Schedule — ${c.id}</h3>
  <p class="hint">Source: ${esc(c.source)} · Principal ${rupee(c.amount)} · ${c.rate}% p.a. (${c.interestMethod==='flat'?'flat':'reducing balance'}) · ${c.period} ${esc((c.frequency||'Monthly').toLowerCase())} instalments<br>
  Outstanding: <b>${rupee(os)}</b> · Interest paid to date: <b>${rupee(cifInterestPaidTotal(cifId))}</b></p>
  ${tbl(['#','Due Date','Principal Due','Interest Due','Total Due','Principal Paid','Interest Paid','Balance','Status'],
    sched.map(s=>[s.inst, fmtDate(s.dueDate), rightCell(rupee(s.principalDue)), rightCell(rupee(s.interestDue)), rightCell(rupee(s.totalDue)),
      rightCell(rupee(s.principalPaid)), rightCell(rupee(s.interestPaid)), rightCell(rupee(s.balance)), badge(s.status, statusColor(s.status))]))}
  <p class="hint" style="margin-top:8px">Interest is shown here per instalment (${esc((c.frequency||'Monthly').toLowerCase())}) for planning, pro-rated by this tranche's actual repayment frequency — never assumed to be monthly. It is only posted to the books (as Interest Paid on Bank Loan/CIF) when actually paid, the same as every other loan in this app.</p>
  <button class="btn secondary small" style="margin-top:8px" onclick="viewCIFEMIReference('${c.id}')">EMI Reference (for comparison)</button>
  <button class="btn secondary small" style="margin-top:8px" onclick="closeModal();viewCIFAppropriationStatement('${c.id}')">Appropriation Statement</button>
  ${c.status!=='Closed' && os>0.5 ? `<button class="btn secondary small" style="margin-top:8px" onclick="closeModal();cifForeclosureForm('${c.id}')">Foreclose (close now)</button>` : ''}`);
}
// Pre-closure/foreclosure of a CIF tranche BEFORE its full schedule runs out — computes the
// up-to-date closure quote (outstanding principal + interest actually accrued to the chosen
// date, never a full remaining instalment or the tranche's original full-tenor flat interest)
// and pre-fills the SAME repayment form/posting path used for an ordinary CIF repayment, so
// nothing new needs to be taught to saveCIFRepayment() — it already closes a tranche the moment
// its outstanding balance reaches zero.
function cifForeclosureForm(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  const today = todayStr();
  const q = computeCIFForeclosure(cifId, today);
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Foreclose CIF — ${c.id}</h3>
  <div class="msg info">This closes the tranche in full, charging up-to-date interest only up to the closure date you choose — not the original full-tenor interest. Change the date below to recompute.</div>
  <p class="hint">Outstanding Principal: <b>${rupee(q.principal)}</b></p>
  <form onsubmit="return saveCIFRepayment(event,'${c.id}')">
    <div class="row">
      <div class="field"><label>Closure Date</label><input type="date" name="date" id="cifForecloseDate" value="${today}" oninput="recomputeCifForeclosureQuote('${c.id}')"></div>
    </div>
    <div class="row">
      <div class="field"><label>Principal Paid ₹</label><input type="number" min="0" step="0.01" name="principal" id="cifForeclosePrincipal" value="${q.principal}" readonly></div>
      <div class="field"><label>Interest Paid ₹ (up to date)</label><input type="number" min="0" step="0.01" name="interest" id="cifForecloseInterest" value="${q.totalInterest}" readonly></div>
    </div>
    <p class="hint" id="cifForecloseBreakup">Already-due interest ${rupee(q.interestAlreadyDue)} + interest for the part-period since the last due date ${rupee(q.proRatedInterest)} = ${rupee(q.totalInterest)}.</p>
    <div class="field"><label>Paid From</label><select name="mode">${paymentModeOptionsHTML('CASH')}</select></div>
    <div class="field"><label>Narration</label><input name="narration" value="Foreclosure"></div>
    <button class="btn" type="submit">Confirm Foreclosure &amp; Close</button>
  </form>`);
}
function recomputeCifForeclosureQuote(cifId){
  const dateEl = document.getElementById('cifForecloseDate'); if(!dateEl) return;
  const q = computeCIFForeclosure(cifId, dateEl.value||todayStr());
  const pEl = document.getElementById('cifForeclosePrincipal'), iEl = document.getElementById('cifForecloseInterest'), bEl = document.getElementById('cifForecloseBreakup');
  if(pEl) pEl.value = q.principal;
  if(iEl) iEl.value = q.totalInterest;
  if(bEl) bEl.textContent = 'Already-due interest '+rupee(q.interestAlreadyDue)+' + interest for the part-period since the last due date '+rupee(q.proRatedInterest)+' = '+rupee(q.totalInterest)+'.';
}
function cifForm(){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record CIF Received</h3>
  <form onsubmit="return saveCIF(event)">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Source</label><input name="source" placeholder="e.g. VO / CLF / NRLM"></div>
    </div>
    <div class="row">
      <div class="field"><label>Amount ₹ *</label><input type="number" min="1" step="0.01" name="amount" id="cifAmountInput" required oninput="updateCifEMIPreview()"></div>
      <div class="field"><label>Interest Rate % p.a.</label><input type="number" min="0" step="0.01" name="rate" id="cifRateInput" value="9" oninput="updateCifEMIPreview()"></div>
      <div class="field"><label>Repayment Period (No. of Instalments)</label><input type="number" min="1" step="1" name="period" id="cifPeriodInput" value="36" oninput="updateCifEMIPreview()"></div>
    </div>
    <div class="row">
      <div class="field"><label>Interest Method</label><input type="hidden" name="interestMethod" id="cifMethodSelect" value="reducing"><input type="text" value="Reducing Balance" disabled style="background:var(--bg-2)"></div>
      <div class="field"><label>Repayment Frequency</label><select name="frequency" id="cifFrequencySelect" onchange="updateCifEMIPreview()"><option value="Monthly" selected>Monthly</option><option value="Fortnightly">Fortnightly</option><option value="Weekly">Weekly</option></select></div>
      <div class="field"><label>Received Into</label><select name="mode">${paymentModeOptionsHTML('BANK')}</select></div>
    </div>
    <div class="hint">9% p.a., reducing balance, 36 monthly instalments is a configurable local default — not an official NRLM/SRLM rate. Change it to match the actual terms of this CIF tranche. Interest is always on the <b>Reducing Balance</b> method — charged only on the principal actually outstanding.</div>
    <div id="cifEMIPreview" class="msg info" style="margin-top:8px;display:none"></div>
    <button class="btn" style="margin-top:8px" type="submit">Post CIF Receipt</button>
  </form>`);
  updateCifEMIPreview();
}
// Same live "what would the EMI be" preview as the New Loan form, shown while entering a CIF
// tranche's terms — informational only, reads the in-progress form fields, never touches DB.
function updateCifEMIPreview(){
  const el = document.getElementById('cifEMIPreview'); if(!el) return;
  const aEl = document.getElementById('cifAmountInput'), rEl = document.getElementById('cifRateInput'),
        nEl = document.getElementById('cifPeriodInput'), fEl = document.getElementById('cifFrequencySelect'),
        mEl = document.getElementById('cifMethodSelect');
  const a = parseFloat(aEl && aEl.value)||0, r = parseFloat(rEl && rEl.value)||0, n = parseInt(nEl && nEl.value)||0;
  const freq = (fEl && fEl.value) || 'Monthly'; const method = (mEl && mEl.value)||'reducing';
  if(!a || !n){ el.style.display='none'; el.innerHTML=''; return; }
  const periodsPerYear = freq==='Weekly'?52:(freq==='Fortnightly'?26:12);
  const emi = computeEMI(a, r, n, periodsPerYear);
  const rows = generateEMIReferenceSchedule(a, r, n, freq, todayStr());
  const totalInterest = Math.round(rows.reduce((s,x)=>s+x.interestComponent,0)*100)/100;
  el.style.display = '';
  el.innerHTML = `If repaid as an <b>equal instalment (EMI)</b> of <b>${rupee(emi)}</b> per ${esc(freq.toLowerCase())} instalment, total interest ≈ ${rupee(totalInterest)}, total payable ≈ ${rupee(Math.round((a+totalInterest)*100)/100)}. <span style="color:var(--muted)">Shown for reference only — this CIF tranche will actually be tracked as equal-principal + reducing-balance interest per instalment.</span>`;
}
function saveCIF(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const data = Object.fromEntries(f.entries());
    const amount = parseFloat(data.amount);
    if(!amount || amount<=0) throw new Error('Enter a valid CIF amount.');
    const {code:mode, bankLoanId} = parseFundMode(data.mode);
    const c = { id: nextId('CIF'), date:data.date, source:data.source, amount, rate:parseFloat(data.rate)||0,
      period:parseInt(data.period)||36, interestMethod:'reducing', frequency:data.frequency||'Monthly', bank:mode, status:'Active' };
    // Post first, add the record only once it succeeds — see the identical comment in saveLoan().
    postTxn({date:data.date,type:'CIF Receipt',debit:mode,credit:'CIF',amount,cifId:c.id,bankLoanId,narration:'CIF received from '+data.source+' ('+c.id+')'});
    DB.cif.push(c);
    logAudit('CIF_RECEIVED', c.id+' received from '+data.source+' — '+rupee(amount));
    closeModal(); flash('ok','CIF receipt posted.'); render();
    viewCIFAppropriationStatement(c.id);
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
function cifRepaymentForm(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record CIF Repayment — ${c.id}</h3>
  <p class="hint">Outstanding: <b>${rupee(cifTrancheOutstanding(cifId))}</b></p>
  <form onsubmit="return saveCIFRepayment(event,'${c.id}')">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Principal Paid ₹</label><input type="number" min="0" step="0.01" name="principal" value="0"></div>
      <div class="field"><label>Interest Paid ₹</label><input type="number" min="0" step="0.01" name="interest" value="0"></div>
    </div>
    <div class="field"><label>Paid From</label><select name="mode">${paymentModeOptionsHTML('CASH')}</select></div>
    <div class="field"><label>Narration</label><input name="narration"></div>
    <button class="btn" type="submit">Post Repayment</button>
  </form>`);
}
function saveCIFRepayment(ev, cifId){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const c = DB.cif.find(x=>x.id===cifId); if(!c) throw new Error('CIF tranche not found.');
    const data = Object.fromEntries(f.entries());
    const principal = parseFloat(data.principal)||0, interest = parseFloat(data.interest)||0;
    if(principal<0||interest<0) throw new Error('Negative amounts are not allowed.');
    if(principal===0 && interest===0) throw new Error('Enter a principal and/or interest amount.');
    const outstanding = cifTrancheOutstanding(cifId);
    if(principal > outstanding+0.5) throw new Error('Principal repayment ('+rupee(principal)+') exceeds the outstanding balance ('+rupee(outstanding)+').');
    const {code:mode, bankLoanId} = parseFundMode(data.mode);
    if(principal>0) postTxn({date:data.date, type:'CIF Repayment', debit:'CIF', credit:mode, amount:principal, cifId, bankLoanId,
      narration:'Principal repaid — '+c.id+(data.narration?(' — '+data.narration):'')});
    if(interest>0) postTxn({date:data.date, type:'CIF Interest', debit:'INTEREST_EXPENSE', credit:mode, amount:interest, cifId, bankLoanId,
      narration:'Interest paid — '+c.id+(data.narration?(' — '+data.narration):'')});
    if(bankLoanId) touchBankLoanDueDate(bankLoanId, data.date); // repaid by drawing on a CC/TL facility
    if(cifTrancheOutstanding(cifId)<=0.5) c.status='Closed';
    closeModal(); flash('ok','CIF repayment posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
function closeCIF(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  if(!cifEligibleForClosure(c)){ flash('error','This CIF tranche still has an outstanding balance and cannot be closed yet.'); render(); return; }
  c.status='Closed'; logAudit('CIF_CLOSED', cifId+' marked closed'); flash('ok','CIF tranche marked closed.'); render();
}
// Appropriation Statement for a CIF tranche received — the same shareable/printable record as a
// member loan's, generated when the CIF receipt is posted (saveCIF()) and available on demand
// afterwards from CIF Management / Schedule.
function cifAppropriationLines(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return [];
  const periodsPerYear = (c.frequency||'Monthly')==='Weekly'?52:((c.frequency||'Monthly')==='Fortnightly'?26:12);
  const emi = computeEMI(c.amount, c.rate, c.period, periodsPerYear);
  return [(DB.profile.name||'SHG')+' — CIF Appropriation Statement', '',
    'CIF ID: '+c.id, 'Source: '+(c.source||'—'), '',
    'Date Received: '+fmtDate(c.date), 'Amount Received & Appropriated: '+rupee(c.amount), 'Received Into: '+accountLabel(c.bank||'CASH'), '',
    'Interest Rate: '+c.rate+'% p.a. ('+(c.interestMethod==='flat'?'Flat':'Reducing Balance')+')',
    'Repayment: '+c.period+' '+(c.frequency||'Monthly')+' instalments (equal-principal + interest)',
    'Reference EMI (if repaid as equal instalments): '+rupee(emi)+' per '+(c.frequency||'Monthly').toLowerCase()+' instalment', '',
    'This statement confirms the above amount has been received and appropriated into the SHG\'s books on the terms shown.'];
}
function viewCIFAppropriationStatement(cifId){
  const c = DB.cif.find(x=>x.id===cifId); if(!c) return;
  const lines = cifAppropriationLines(cifId);
  window.__cifAppropriationShareText = lines.join('\n');
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>CIF Appropriation Statement</h3>
    <div class="card" style="white-space:pre-wrap;font-family:var(--mono);font-size:12.5px">${esc(lines.join('\n'))}</div>
    <button class="btn secondary small" style="margin-top:8px" onclick="shareCIFAppropriationStatement()">Share (WhatsApp/Email)</button>
    <button class="btn secondary small" style="margin-top:8px" onclick="window.print()">🖨 Print</button>`);
}
function shareCIFAppropriationStatement(){ shareText('CIF Appropriation Statement', window.__cifAppropriationShareText||'Not generated yet.'); }

/* ============================================================ REVOLVING FUND */
function viewRevolvingFund(){
  let html = `<div class="section-title"><h2>Revolving Fund (RF)</h2><button class="btn" onclick="rfForm()">+ Record RF Received</button></div>`;
  html += `<div class="msg info">Revolving Fund is the initial support typically extended to a new SHG ahead of CIF/bank linkage, to help build its financial base and internal-lending track record.</div>`;
  html += `<div class="grid cols2">${stat('Total RF Received', rupee(DB.revolvingFund.reduce((s,c)=>s+(c.amount||0),0)))}${stat('RF Outstanding (Liability)', rupee(revolvingFundOutstanding()))}</div>`;
  html += `<div class="card">${DB.revolvingFund.length ? tbl(['Date','Source','Amount','Rate %','Period (months)','Received Into'],
    DB.revolvingFund.map(c=>[fmtDate(c.date), esc(c.source), rightCell(rupee(c.amount)), c.rate+'%', c.period, esc(c.bank)])) :
    `<div class="empty">No Revolving Fund recorded yet.</div>`}</div>`;
  return html;
}
function revolvingFundOutstanding(){ return accountBalance('REVOLVING_FUND'); }
function rfForm(){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record Revolving Fund Received</h3>
  <form onsubmit="return saveRF(event)">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Source</label><input name="source" placeholder="e.g. VO / CLF / NRLM"></div>
    </div>
    <div class="row">
      <div class="field"><label>Amount ₹ *</label><input type="number" min="1" step="0.01" name="amount" required></div>
      <div class="field"><label>Interest Rate % p.a.</label><input type="number" min="0" step="0.01" name="rate" value="0"></div>
      <div class="field"><label>Repayment Period (months)</label><input type="number" min="1" step="1" name="period" value="60"></div>
    </div>
    <div class="field"><label>Received Into</label><select name="mode">${paymentModeOptionsHTML('BANK')}</select></div>
    <button class="btn" type="submit">Post RF Receipt</button>
  </form>`);
}
function saveRF(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const data = Object.fromEntries(f.entries());
    const {code:mode, bankLoanId} = parseFundMode(data.mode);
    // Post the transaction FIRST — only add the Revolving Fund record once the receipt actually
    // posts, so a failed posting (e.g. an invalid amount) never leaves a Revolving Fund entry on
    // record with no matching transaction behind it.
    postTxn({date:data.date,type:'Revolving Fund Receipt',debit:mode,credit:'REVOLVING_FUND',amount:data.amount,bankLoanId,narration:'Revolving Fund received from '+data.source});
    DB.revolvingFund.push({date:data.date, source:data.source, amount:parseFloat(data.amount), rate:parseFloat(data.rate)||0, period:parseInt(data.period)||60, bank:mode});
    closeModal(); flash('ok','Revolving Fund receipt posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}

/* ============================================================ BANK LOAN TO SHG (TL / CC) */
// Tracks credit the SHG itself borrows FROM the bank — Term Loan (TL) and Cash Credit (CC) —
// separately from Member Loans (which the SHG lends TO its own members) and separately from
// the draft-letter Bank Loan Application. Sanction, drawal (utilisation) and repayment are
// each their own step, matching how a real TL/CC facility actually works: sanctioning a limit
// has no cash effect by itself; only an actual drawal or repayment moves money.
function bankLoanAcct(type){ return type==='CC' ? 'BANK_CC' : 'BANK_TL'; }
// "Utilised" = cumulative amount ever drawn against the sanctioned limit (a figure that only
// grows). "Outstanding Payable" (below) is the separate, currently-owed amount — drawals minus
// repayments — computed straight from the ledger, so the two can never silently drift apart.
// Counts ANY transaction that credits this facility's account (increases the liability) for this
// bankLoanId — not just ones typed exactly 'Bank Loan Drawal' — because a member loan, an expense
// or a CIF/RF receipt can now also be funded directly from a CC/TL account (see
// paymentModeOptionsHTML()); every one of those is just as much a draw against the sanctioned
// limit as a Drawal posted from the Bank Loan to SHG screen itself.
function bankLoanUtilised(bankLoanId){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return 0;
  const acct = bankLoanAcct(loan.type);
  return DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.bankLoanId===bankLoanId && t.credit===acct).reduce((s,t)=>s+t.amount,0);
}
function bankLoanOutstanding(bankLoanId){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return 0;
  return Math.max(0, accountBalance(bankLoanAcct(loan.type), {bankLoanId}));
}
// Every account the SHG can actually pay from / receive money into, for "mode"-style selectors —
// Cash, the (single, combined) Bank savings balance, UPI, plus one option per currently-Active CC
// or Term Loan facility under Bank Loan to SHG. A CC/TL facility is a real account the SHG can draw
// on or deposit into directly (that is literally what a Cash Credit account is), so letting a
// meeting collection, a loan disbursement, a CIF/RF receipt or an expense be paid straight out of
// one — instead of always routing through the generic Bank balance first — is a genuine, correct
// option, not a shortcut. CC/TL options are compound-valued ("BANK_CC|BKLN-0003") so the specific
// facility travels with the choice; parseFundMode() below splits it back apart. Only Active
// facilities are offered — a Closed one has nothing left to draw on or pay down.
function paymentModeOptionsHTML(selected){
  const opts = [{value:'CASH',label:'Cash'},{value:'BANK',label:'Bank (Savings Account)'},{value:'UPI',label:'UPI'}];
  (DB.bankLoans||[]).filter(b=>b.status!=='Closed' && b.type==='CC').forEach(b=>{
    opts.push({value:'BANK_CC|'+b.id, label:'Cash Credit (CC) Account — '+(b.loanAccountNo||b.id)});
  });
  (DB.bankLoans||[]).filter(b=>b.status!=='Closed' && b.type==='TL').forEach(b=>{
    opts.push({value:'BANK_TL|'+b.id, label:'Term Loan (TL) Account — '+(b.loanAccountNo||b.id)});
  });
  return opts.map(o=>`<option value="${o.value}" ${o.value===selected?'selected':''}>${esc(o.label)}</option>`).join('');
}
// Splits a paymentModeOptionsHTML() selection back into the real ledger account code and, for a
// CC/TL choice, which specific facility it refers to (undefined for Cash/Bank/UPI).
function parseFundMode(raw){
  const s = String(raw||'');
  if(s.indexOf('|')===-1) return {code:s};
  const [code,bankLoanId] = s.split('|');
  return {code, bankLoanId};
}
// A CC/TL facility's due-reminder schedule starts the moment money is first actually drawn against
// it (see saveBankLoanDrawal) — this applies that exact same rule when the first-ever movement
// against a facility happens to arrive via a general entry screen (a loan disbursed, an expense
// paid, etc.) instead of the dedicated Drawal form, so the reminder still fires correctly either way.
function touchBankLoanDueDate(bankLoanId, date){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId);
  if(loan && !loan.nextDueDate) loan.nextDueDate = addPeriod(date, 1, loan.repayFrequency||'Monthly');
}
// Every Active facility with a nextDueDate on or before today is "due" — a Term Loan instalment
// or Cash Credit interest payment the SHG owes the bank. Returned oldest-due-first so the most
// overdue facility leads the reminder banner. A facility with no nextDueDate set yet (nothing
// drawn against it so far, or the user hasn't entered a schedule) is never flagged — there is
// nothing concrete to be reminded of until money has actually been drawn.
// asOfDate is optional and defaults to today (every existing caller passes nothing, so behaviour
// there is unchanged) — the Meeting module passes the selected Meeting Date so a backdated
// meeting's Smart Issues reflect what was actually due as of that date, not today's real date.
function bankLoanDueReminders(asOfDate){
  const today = asOfDate || todayStr();
  return (DB.bankLoans||[]).filter(b=>b.status!=='Closed' && b.nextDueDate && b.nextDueDate<=today)
    .map(b=>({loan:b, overdueDays: Math.max(0, daysBetween(b.nextDueDate, today))}))
    .sort((a,b)=>b.overdueDays-a.overdueDays);
}
// The rate actually applicable to a given calendar date is whichever slab has the LATEST
// fromDate that is still <= that date — i.e. banks apply the new rate to interest accruing from
// the day it takes effect onward, never retroactively re-rating days already passed.
function bankLoanRateOnDate(loan, date){
  const slabs = (loan.interestSlabs||[]).filter(s=>s.fromDate<=date).sort((a,b)=>a.fromDate<b.fromDate?1:-1);
  return slabs.length ? slabs[0].rate : (loan.rate||0);
}
function addBankLoanInterestSlab(bankLoanId, fromDate, rate){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  rate = parseFloat(rate); if(isNaN(rate) || rate<0 || !fromDate) return;
  if(!loan.interestSlabs) loan.interestSlabs = [];
  loan.interestSlabs = loan.interestSlabs.filter(s=>s.fromDate!==fromDate); // a new rate entered for a date already on file replaces it, rather than duplicating
  loan.interestSlabs.push({fromDate, rate});
  loan.interestSlabs.sort((a,b)=>a.fromDate<b.fromDate?-1:1);
  logAudit('BANK_LOAN_RATE_SLAB', loan.id+': interest rate slab added — '+rate+'% effective from '+fmtDate(fromDate));
  render();
}
function removeBankLoanInterestSlab(bankLoanId, idx){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  if(loan.interestSlabs.length<=1){ flash('error','At least one interest rate slab must remain.'); render(); return; }
  loan.interestSlabs.splice(idx,1);
  render();
}
// Computes interest on this TL/CC facility for a period using its ACTUAL daily outstanding
// balance (drawals increase it, repayments reduce it — reconstructed from the ledger, so it is
// never a separate assumption from what's actually posted) and whichever interest rate slab was
// in effect on each individual day — exactly how a bank computes CC/TL interest on its own
// statement, so the figure here is meant to TALLY with that statement, not merely approximate it.
// Uses a 365-day year (the near-universal Indian banking convention for CC/TL interest).
function computeBankLoanInterestSlabwise(bankLoanId, from, to){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId);
  if(!loan) return { total:0, days:0, bySlab:[], segments:[] };
  const acct = bankLoanAcct(loan.type);
  // Opening balance strictly BEFORE `from` (upToDate is inclusive, so use the day before).
  const fromMinus1 = (()=>{ const d=new Date(from+'T00:00:00'); d.setDate(d.getDate()-1); return d.toISOString().slice(0,10); })();
  let balance = accountBalance(acct, {bankLoanId, upToDate: fromMinus1});
  const openingBalance = balance;
  // Every balance-changing event strictly within [from, to], in date order. This is deliberately
  // type-agnostic — ANY non-reversed transaction that debits or credits this facility's account for
  // this bankLoanId counts (not only ones typed 'Bank Loan Drawal'/'Bank Loan Repayment'), because a
  // member loan, an expense, or a CIF/RF receipt can now be funded directly from a CC/TL account
  // (see paymentModeOptionsHTML()). Reading straight off the general ledger — a credit increases the
  // liability, a debit decreases it, same sign convention as accountBalance() — means the slab-wise
  // interest calculation can never silently disagree with the facility's own Outstanding Payable
  // (bankLoanOutstanding()), however the movement was actually posted.
  const events = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.bankLoanId===bankLoanId && t.date>=from && t.date<=to &&
      (t.debit===acct || t.credit===acct))
    .sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:0));
  const segments = [];
  let cursor = from;
  const addDays = (d,n)=>{ const dt=new Date(d+'T00:00:00'); dt.setDate(dt.getDate()+n); return dt.toISOString().slice(0,10); };
  const dayDiff = (a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);
  // Group events by date (several movements can land on the same day) so each distinct date only
  // starts one new balance segment.
  const byDate = {};
  events.forEach(t=>{ (byDate[t.date] = byDate[t.date]||[]).push(t); });
  const eventDates = Object.keys(byDate).sort();
  eventDates.forEach(d=>{
    if(d>cursor){ segments.push({from:cursor, to: addDays(d,-1), balance}); cursor = d; }
    byDate[d].forEach(t=>{ balance += (t.credit===acct ? t.amount : 0) - (t.debit===acct ? t.amount : 0); });
  });
  if(cursor<=to) segments.push({from:cursor, to, balance});
  let total = 0; const slabTotals = {};
  segments.forEach(seg=>{
    const days = dayDiff(seg.from, seg.to)+1;
    const rate = bankLoanRateOnDate(loan, seg.from);
    const interest = Math.round(seg.balance*rate/100*(days/365)*100)/100;
    total = Math.round((total+interest)*100)/100;
    slabTotals[rate] = Math.round(((slabTotals[rate]||0)+interest)*100)/100;
    seg.days = days; seg.rate = rate; seg.interest = interest;
  });
  const bySlab = Object.keys(slabTotals).sort((a,b)=>a-b).map(rate=>({rate:parseFloat(rate), interest:slabTotals[rate]}));
  return { total, bySlab, segments, openingBalance: Math.round(openingBalance*100)/100 };
}
function postComputedBankLoanInterest(bankLoanId){
  const u = bankLoanInterestUI(bankLoanId);
  const calc = computeBankLoanInterestSlabwise(bankLoanId, u.from, u.to);
  if(calc.total<=0){ flash('error','Computed interest is zero — nothing to post.'); render(); return; }
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  postTxn({date:u.to, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:u.mode||'BANK', amount:calc.total, bankLoanId,
    narration:'Interest '+fmtDate(u.from)+' to '+fmtDate(u.to)+' — '+loan.id+' ('+loan.type+') — slab-wise computed, to tally with bank statement'});
  flash('ok','Computed interest of '+rupee(calc.total)+' posted. Verify it against the bank statement for this period.'); render();
}
function bankLoanInterestUI(bankLoanId){
  if(!window.__bkLoanInterestUI) window.__bkLoanInterestUI = {};
  if(!window.__bkLoanInterestUI[bankLoanId]) window.__bkLoanInterestUI[bankLoanId] = { from: fyStart(), to: todayStr(), mode:'BANK' };
  return window.__bkLoanInterestUI[bankLoanId];
}
function updateBankLoanInterestUI(bankLoanId, field, val){ bankLoanInterestUI(bankLoanId)[field]=val; render(); }
function viewBankLoanToSHG(){
  let html = `<div class="section-title"><h2>Bank Loan to SHG (TL / CC)</h2><button class="btn" onclick="bankLoanSanctionForm()">+ Record Sanction</button></div>`;
  html += `<div class="msg info">This records credit the bank extends TO the SHG (Term Loan or Cash Credit) — separate from Member Loans, which the SHG lends to its own members. Sanctioning a facility has no cash effect by itself; only an actual drawal or repayment posts to the ledger.</div>`;
  html += `<div class="grid cols3">
    ${stat('TL Outstanding', rupee(accountBalance('BANK_TL')))}
    ${stat('CC Outstanding', rupee(accountBalance('BANK_CC')))}
    ${stat('Total Bank Loan Outstanding', rupee(accountBalance('BANK_TL')+accountBalance('BANK_CC')))}
  </div>`;
  if(!DB.bankLoans.length){ html += `<div class="card"><div class="empty">No TL/CC facility recorded yet.</div></div>`; return html; }
  html += `<div class="card">${tbl(['Facility ID','Bank A/c No.','Type','Sanction Date','Sanctioned Amount','Utilised','Not Utilised','Outstanding Payable','Current Rate %','Next Due',''],
    DB.bankLoans.map(b=>{
      const utilised = bankLoanUtilised(b.id);
      const notUtilised = Math.max(0, Math.round((b.sanctionedAmount-utilised)*100)/100);
      const overdue = b.status!=='Closed' && b.nextDueDate && b.nextDueDate<=todayStr();
      const nextDueCell = b.nextDueDate ? (overdue ? badge(fmtDate(b.nextDueDate)+' — Due', 'red') : fmtDate(b.nextDueDate)) : '<span class="hint">Not set</span>';
      return [b.id, esc(b.loanAccountNo||'—'), b.type, fmtDate(b.sanctionDate), rightCell(rupee(b.sanctionedAmount)), rightCell(rupee(utilised)),
        rightCell(notUtilised>0?rupee(notUtilised):'—'), rightCell(rupee(bankLoanOutstanding(b.id))), bankLoanRateOnDate(b, todayStr())+'%', nextDueCell,
        `<button class="btn small secondary" onclick="bankLoanDrawalForm('${b.id}')">Drawal</button> <button class="btn small secondary" onclick="bankLoanRepaymentForm('${b.id}')">Repay</button> <button class="btn small secondary" onclick="bankLoanScheduleForm('${b.id}')">Set/Edit Due</button>`];
    }))}</div>`;

  DB.bankLoans.forEach(b=>{ html += viewBankLoanInterestCard(b); });
  return html;
}
// Per-facility card: manage interest rate slabs (a TL/CC's rate can change over its life — a new
// slab is added effective from whichever date the bank revises it) and compute interest for any
// period using the ACTUAL daily outstanding balance and whichever slab applied on each day —
// meant to be compared line-by-line against the bank's own statement before posting it.
function viewBankLoanInterestCard(b){
  const u = bankLoanInterestUI(b.id);
  const slabs = (b.interestSlabs||[]).slice().sort((a,b2)=>a.fromDate<b2.fromDate?-1:1);
  const calc = computeBankLoanInterestSlabwise(b.id, u.from, u.to);
  let html = `<div class="card"><h3>Interest Rate Slabs & Slab-wise Interest — ${b.id} (${b.type}, A/c ${esc(b.loanAccountNo||'—')})</h3>`;
  html += `<p class="hint">Record every rate the bank has applied to this facility and the date it took effect — interest below is computed on the ACTUAL daily outstanding balance using whichever rate applied on each day, the same way the bank computes it on your statement.</p>`;
  html += slabs.length ? tbl(['Effective From','Rate % p.a.',''], slabs.map((s,i)=>[fmtDate(s.fromDate), s.rate+'%',
    slabs.length>1?`<button class="btn small danger" onclick="removeBankLoanInterestSlab('${b.id}',${b.interestSlabs.indexOf(s)})">Remove</button>`:''])) : `<div class="empty">No slabs recorded.</div>`;
  html += `<form onsubmit="return addSlabForm(event,'${b.id}')" style="margin-top:8px"><div class="row">
    <div class="field"><label>Effective From</label><input type="date" name="fromDate" value="${todayStr()}"></div>
    <div class="field"><label>Rate % p.a.</label><input type="number" min="0" step="0.01" name="rate" required></div>
    <div class="field" style="align-self:flex-end"><button class="btn secondary small" type="submit">+ Add Rate Slab</button></div>
  </div></form>`;

  html += `<div class="row" style="margin-top:14px">
    <div class="field"><label>Interest Period From</label><input type="date" value="${u.from}" onchange="updateBankLoanInterestUI('${b.id}','from',this.value)"></div>
    <div class="field"><label>Interest Period To</label><input type="date" value="${u.to}" onchange="updateBankLoanInterestUI('${b.id}','to',this.value)"></div>
    <div class="field"><label>Debit From (paid via)</label><select onchange="updateBankLoanInterestUI('${b.id}','mode',this.value)"><option value="BANK" ${u.mode==='BANK'?'selected':''}>Bank</option><option value="CASH" ${u.mode==='CASH'?'selected':''}>Cash</option></select></div>
  </div>`;
  html += `<div class="grid cols3" style="margin-top:8px">${stat('Opening Balance (start of period)', rupee(calc.openingBalance||0))}${stat('Computed Interest (slab-wise, daily balance)', '<b>'+rupee(calc.total)+'</b>')}${stat('Segments used in calculation', calc.segments.length)}</div>`;
  if(calc.bySlab.length>1) html += `<p class="hint" style="margin-top:6px">Slab-wise break-up: `+calc.bySlab.map(s=>s.rate+'% → '+rupee(s.interest)).join(' + ')+` = `+rupee(calc.total)+`</p>`;
  html += `<details style="margin-top:8px"><summary style="cursor:pointer;color:var(--navy-2);font-weight:600">Show day-wise segments used (for tallying against the bank statement)</summary>
    ${tbl(['From','To','Days','Balance','Rate %','Interest'], calc.segments.map(s=>[fmtDate(s.from), fmtDate(s.to), s.days, rightCell(rupee(s.balance)), s.rate+'%', rightCell(rupee(s.interest))]))}
  </details>`;
  html += `<div style="margin-top:10px"><button class="btn" onclick="postComputedBankLoanInterest('${b.id}')">Post This Interest (${rupee(calc.total)})</button> <span class="hint">Compare the figure above against your bank statement for the same period before posting.</span></div>`;
  html += `</div>`;
  return html;
}
function addSlabForm(ev, bankLoanId){
  ev.preventDefault(); const f=new FormData(ev.target);
  addBankLoanInterestSlab(bankLoanId, f.get('fromDate'), f.get('rate'));
  return false;
}
function bankLoanSanctionForm(){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record TL / CC Sanction</h3>
  <p class="hint">This only records that a facility has been sanctioned — no accounting entry is posted until money is actually drawn.</p>
  <form onsubmit="return saveBankLoanSanction(event)">
    <div class="row">
      <div class="field"><label>Facility Type *</label><select name="type" id="bankLoanTypeSelect" onchange="toggleBankLoanTypeFields()"><option value="TL">Term Loan (TL)</option><option value="CC">Cash Credit (CC)</option></select></div>
      <div class="field"><label>Sanction Date</label><input type="date" name="sanctionDate" value="${todayStr()}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Loan/CC Account Number *<span class="hint">(as issued by the bank on the sanction letter)</span></label><input name="loanAccountNo" required></div>
      <div class="field"><label id="bankLoanAmountLabel">Sanctioned Amount ₹ *</label><input type="number" min="1" step="0.01" name="sanctionedAmount" required></div>
    </div>
    <div class="row">
      <div class="field"><label>Interest Rate % p.a.</label><input type="number" min="0" step="0.01" name="rate" value="10"></div>
      <div class="field" id="bankLoanTenureField"><label>Tenure (months, for TL)</label><input type="number" min="1" step="1" name="tenureMonths" value="60"></div>
      <div class="field"><label>Bank Account</label><select name="bankAccount">${(DB.profile.banks||[]).length ? DB.profile.banks.map(b=>`<option value="${esc(b.bank+' - '+b.accno)}">${esc(b.bank)} — ${esc(b.accno)}</option>`).join('') : `<option value="">Not specified</option>`}</select></div>
    </div>
    <div class="row">
      <div class="field"><label id="bankLoanFreqLabel">Instalment / Interest Frequency</label><select name="repayFrequency"><option value="Monthly" selected>Monthly</option><option value="Quarterly">Quarterly</option><option value="Half-Yearly">Half-Yearly</option><option value="Yearly">Yearly</option></select></div>
      <div class="field"><label id="bankLoanInstAmtLabel">Instalment Amount ₹ <span class="hint">(EMI for TL; expected interest for CC — optional)</span></label><input type="number" min="0" step="0.01" name="instalmentAmount"></div>
      <div class="field"><label>Next Due Date <span class="hint">(leave blank to set automatically from the first Drawal)</span></label><input type="date" name="nextDueDate"></div>
    </div>
    <div class="field"><label>Narration</label><input name="narration"></div>
    <p class="hint" id="bankLoanTypeHint">Once a Next Due Date is set (here, or after the first Drawal), the app will keep reminding you — right from the moment the app opens, on every screen — as soon as that instalment/interest falls due, until a Repayment is posted against this facility.</p>
    <button class="btn" type="submit">Save Sanction</button>
  </form>`);
  toggleBankLoanTypeFields();
}
// A Term Loan (TL) is a fixed EMI-style loan with a real tenure; a Cash Credit (CC) facility is a
// revolving limit with no fixed repayment period at all — only the sanctioned limit, rate and
// account number genuinely apply to both. Selecting CC hides the TL-only Tenure field entirely
// (rather than leaving a "months, for TL" field sitting there for a facility it doesn't apply to)
// and relabels the interest-tracking fields so they read as what a CC account actually has:
// periodic interest on the utilised balance, not an instalment/EMI schedule.
function toggleBankLoanTypeFields(){
  const type = (document.getElementById('bankLoanTypeSelect')||{}).value || 'TL';
  const isCC = type==='CC';
  const tenureField = document.getElementById('bankLoanTenureField');
  if(tenureField) tenureField.style.display = isCC ? 'none' : '';
  const amountLabel = document.getElementById('bankLoanAmountLabel');
  if(amountLabel) amountLabel.textContent = isCC ? 'Sanctioned Limit ₹ *' : 'Sanctioned Amount ₹ *';
  const freqLabel = document.getElementById('bankLoanFreqLabel');
  if(freqLabel) freqLabel.textContent = isCC ? 'Interest Debit Frequency' : 'Instalment / Interest Frequency';
  const instLabel = document.getElementById('bankLoanInstAmtLabel');
  if(instLabel) instLabel.innerHTML = isCC ? 'Expected Interest ₹ <span class="hint">(per period — optional, for the due reminder only)</span>' : 'Instalment Amount ₹ <span class="hint">(EMI — optional, for the due reminder only)</span>';
  const typeHint = document.getElementById('bankLoanTypeHint');
  if(typeHint) typeHint.innerHTML = isCC
    ? 'A Cash Credit facility has no fixed tenure or EMI — only the sanctioned limit, rate and account number are required. Once a Next Due Date is set (here, or after the first Drawal), the app will keep reminding you — on every screen — as soon as interest falls due, until a Repayment is posted against this facility.'
    : 'Once a Next Due Date is set (here, or after the first Drawal), the app will keep reminding you — right from the moment the app opens, on every screen — as soon as that instalment/interest falls due, until a Repayment is posted against this facility.';
}
function saveBankLoanSanction(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const data = Object.fromEntries(f.entries());
    const sanctionedAmount = parseFloat(data.sanctionedAmount);
    if(!sanctionedAmount || sanctionedAmount<=0) throw new Error('Enter a valid sanctioned amount.');
    if(!(data.loanAccountNo||'').trim()) throw new Error('Enter the Loan/CC Account Number issued by the bank.');
    const rate0 = parseFloat(data.rate)||0;
    const loan = { id: nextId('BKLN'), type:data.type, loanAccountNo:(data.loanAccountNo||'').trim(), sanctionDate:data.sanctionDate, sanctionedAmount,
      rate: rate0, tenureMonths: data.type==='CC' ? 0 : (parseInt(data.tenureMonths)||60), bankAccount:data.bankAccount||'',
      repayFrequency: data.repayFrequency||'Monthly', instalmentAmount: parseFloat(data.instalmentAmount)||0,
      nextDueDate: data.nextDueDate||'',
      narration:data.narration||'', status:'Active',
      interestSlabs: [{fromDate:data.sanctionDate, rate:rate0}] };
    DB.bankLoans.push(loan);
    logAudit('BANK_LOAN_SANCTIONED', loan.id+' ('+loan.type+', A/c No. '+loan.loanAccountNo+') sanctioned — '+rupee(sanctionedAmount));
    closeModal(); flash('ok','Sanction recorded. Use Drawal to record money actually received.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
function bankLoanDrawalForm(bankLoanId){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  const notUtilised = Math.max(0, Math.round((loan.sanctionedAmount-bankLoanUtilised(loan.id))*100)/100);
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record Drawal / Utilisation — ${loan.id} (${loan.type})</h3>
  <p class="hint">Facility A/c No.: <b>${esc(loan.loanAccountNo||'—')}</b>${loan.bankAccount?(' &nbsp;·&nbsp; Linked Bank Account: <b>'+esc(loan.bankAccount)+'</b>'):''}</p>
  <p class="hint">Sanctioned: ${rupee(loan.sanctionedAmount)} · Not yet utilised: <b>${rupee(notUtilised)}</b></p>
  <form onsubmit="return saveBankLoanDrawal(event,'${loan.id}')">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Amount ₹ *</label><input type="number" min="0.01" max="${notUtilised}" step="0.01" name="amount" required></div>
      <div class="field"><label>Received Into</label><select name="mode"><option value="BANK">Bank</option><option value="CASH">Cash</option></select></div>
    </div>
    <div class="field"><label>Narration</label><input name="narration"></div>
    <button class="btn" type="submit">Post Drawal</button>
  </form>`);
}
function saveBankLoanDrawal(ev, bankLoanId){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) throw new Error('Facility not found.');
    const data = Object.fromEntries(f.entries());
    const amount = parseFloat(data.amount)||0;
    if(amount<=0) throw new Error('Enter a drawal amount greater than zero.');
    const notUtilised = Math.max(0, Math.round((loan.sanctionedAmount-bankLoanUtilised(loan.id))*100)/100);
    if(amount > notUtilised+0.5) throw new Error('Drawal amount ('+rupee(amount)+') exceeds the un-utilised sanctioned amount ('+rupee(notUtilised)+').');
    // The facility's own Loan/CC Account Number (and, when drawn into Bank, the SHG's linked
    // account it lands in) is folded into the narration automatically — so it shows on the Bank
    // Book, General Ledger and printed vouchers without having to be re-typed every time, and
    // without needing to cross-reference the facility ID back to the sanction record to find it.
    const acctNote = ' [A/c No. '+(loan.loanAccountNo||'—')+(data.mode==='BANK' && loan.bankAccount ? ' → '+loan.bankAccount : '')+']';
    postTxn({date:data.date, type:'Bank Loan Drawal', debit:data.mode, credit:bankLoanAcct(loan.type), amount, bankLoanId,
      narration:'Drawal against '+loan.id+' ('+loan.type+')'+acctNote+(data.narration?(' — '+data.narration):'')});
    // Starts the due-reminder schedule the moment money is first actually drawn, if a Next Due
    // Date wasn't already set at sanction — nothing to be reminded of before that.
    if(!loan.nextDueDate) loan.nextDueDate = addPeriod(data.date, 1, loan.repayFrequency||'Monthly');
    closeModal(); flash('ok','Drawal posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
function bankLoanRepaymentForm(bankLoanId){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Record Repayment — ${loan.id} (${loan.type})</h3>
  <p class="hint">Facility A/c No.: <b>${esc(loan.loanAccountNo||'—')}</b>${loan.bankAccount?(' &nbsp;·&nbsp; Linked Bank Account: <b>'+esc(loan.bankAccount)+'</b>'):''}</p>
  <p class="hint">Outstanding Payable: <b>${rupee(bankLoanOutstanding(loan.id))}</b></p>
  <form onsubmit="return saveBankLoanRepayment(event,'${loan.id}')">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Principal Paid ₹</label><input type="number" min="0" step="0.01" name="principal" value="0"></div>
      <div class="field"><label>Interest Paid ₹</label><input type="number" min="0" step="0.01" name="interest" value="0"></div>
    </div>
    <div class="field"><label>Paid From</label><select name="mode"><option value="CASH">Cash</option><option value="BANK">Bank</option></select></div>
    <div class="field"><label>Narration</label><input name="narration"></div>
    <button class="btn" type="submit">Post Repayment</button>
  </form>`);
}
function saveBankLoanRepayment(ev, bankLoanId){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) throw new Error('Facility not found.');
    const data = Object.fromEntries(f.entries());
    const principal = parseFloat(data.principal)||0, interest = parseFloat(data.interest)||0;
    if(principal<0||interest<0) throw new Error('Negative amounts are not allowed.');
    if(principal===0 && interest===0) throw new Error('Enter a principal and/or interest amount.');
    const outstanding = bankLoanOutstanding(loan.id);
    if(principal > outstanding+0.5) throw new Error('Principal repayment ('+rupee(principal)+') exceeds the outstanding payable ('+rupee(outstanding)+').');
    // Same account-number folding as the Drawal form above, so a repayment paid FROM Bank also
    // shows the facility account number and the SHG's own linked account it was paid from.
    const acctNote = ' [A/c No. '+(loan.loanAccountNo||'—')+(data.mode==='BANK' && loan.bankAccount ? ' ← '+loan.bankAccount : '')+']';
    if(principal>0) postTxn({date:data.date, type:'Bank Loan Repayment', debit:bankLoanAcct(loan.type), credit:data.mode, amount:principal, bankLoanId,
      narration:'Principal repaid — '+loan.id+' ('+loan.type+')'+acctNote+(data.narration?(' — '+data.narration):'')});
    if(interest>0) postTxn({date:data.date, type:'Bank Loan Interest', debit:'INTEREST_EXPENSE', credit:data.mode, amount:interest, bankLoanId,
      narration:'Interest paid — '+loan.id+' ('+loan.type+')'+acctNote+(data.narration?(' — '+data.narration):'')});
    // A payment (principal and/or interest) is treated as clearing whatever was currently due —
    // this is what actually makes the due-reminder banner go away "till its deposit": either the
    // facility is now fully closed (nothing left to ever be reminded about), or the due date
    // rolls forward one instalment/interest cycle so the reminder stays quiet until the next one.
    if(bankLoanOutstanding(loan.id)<=0.5){ loan.status='Closed'; loan.nextDueDate=''; }
    else if(loan.nextDueDate){ loan.nextDueDate = addPeriod(loan.nextDueDate, 1, loan.repayFrequency||'Monthly'); }
    closeModal(); flash('ok','Repayment posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
// Lets the Next Due Date / Instalment Amount / Frequency be set or corrected directly — for a
// facility sanctioned before a schedule was known, or when the bank revises the EMI/interest
// cycle. Posts nothing to the ledger; it only changes when the due-reminder banner will next fire.
function bankLoanScheduleForm(bankLoanId){
  const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Set / Edit Due Schedule — ${loan.id} (${loan.type})</h3>
  <p class="hint">Facility A/c No.: <b>${esc(loan.loanAccountNo||'—')}</b></p>
  <p class="hint">This only controls when the "instalment/interest due" reminder appears — it never posts anything to the ledger. Use Repay to actually record a payment.</p>
  <form onsubmit="return saveBankLoanSchedule(event,'${loan.id}')">
    <div class="row">
      <div class="field"><label>Next Due Date</label><input type="date" name="nextDueDate" value="${loan.nextDueDate||''}"></div>
      <div class="field"><label>Instalment / Interest Frequency</label><select name="repayFrequency">${['Monthly','Quarterly','Half-Yearly','Yearly'].map(fq=>`<option value="${fq}" ${(loan.repayFrequency||'Monthly')===fq?'selected':''}>${fq}</option>`).join('')}</select></div>
      <div class="field"><label>Instalment Amount ₹</label><input type="number" min="0" step="0.01" name="instalmentAmount" value="${loan.instalmentAmount||''}"></div>
    </div>
    <button class="btn" type="submit">Save</button>
  </form>`);
}
function saveBankLoanSchedule(ev, bankLoanId){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const loan = DB.bankLoans.find(b=>b.id===bankLoanId); if(!loan) throw new Error('Facility not found.');
    const data = Object.fromEntries(f.entries());
    loan.nextDueDate = data.nextDueDate||'';
    loan.repayFrequency = data.repayFrequency||'Monthly';
    loan.instalmentAmount = parseFloat(data.instalmentAmount)||0;
    closeModal(); flash('ok','Due schedule updated.'); render();
  }catch(e){ flash('error',e.message); render(); }
  return false;
}

/* ============================================================ TRANSACTIONS / VOUCHERS */
function viewTransactions(){
  let html = `<div class="section-title"><h2>Transactions / Vouchers</h2><button class="btn" onclick="txnForm()">+ New Voucher</button></div>`;
  const rows = DB.transactions.slice().reverse().slice(0,300).map(t=>[
    fmtDate(t.date), t.voucherNo, t.type, accountLabel(t.debit), accountLabel(t.credit), rightCell(rupee(t.amount)),
    esc(t.narration), t.reversed?badge('Reversed','grey'):(t.type==='Reversal'?badge('Reversal','amber'):badge('Posted','green')),
    t.reversed||t.type==='Reversal' ? '' : `<button class="btn small danger" onclick="doReverse('${t.id}')">Reverse</button>`
  ]);
  html += `<div class="card">${DB.transactions.length ? tbl(['Date','Voucher','Type','Debit','Credit','Amount','Narration','Status',''], rows) : `<div class="empty">No transactions yet.</div>`}
  ${DB.transactions.length>300?'<div class="hint" style="margin-top:8px">Showing latest 300 of '+DB.transactions.length+'. Use Reports to export the full list.</div>':''}
  </div>`;
  return html;
}
function txnForm(){
  const debitOpts = DB.expenseCategories.map(c=>({value:'EXP_'+c,label:'Expense: '+c}))
    .concat([{value:'OTHER_ASSETS',label:accountLabel('OTHER_ASSETS')+' (Asset Purchase)'},{value:'__NEW__',label:'+ Add New Expense Head…'}]);
  const creditOpts = FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)}));
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>New Journal Voucher</h3>
  <div class="helpbox">Use this for entries not covered by Meetings/Savings/Loans/CIF/Revolving Fund/Bank Loan screens. The accounts shown change with the transaction's nature, so you can only post to accounts that actually make sense together.</div>
  <form onsubmit="return saveManualTxn(event)">
    <div class="row">
      <div class="field"><label>Date</label><input type="date" name="date" value="${todayStr()}"></div>
      <div class="field"><label>Transaction Nature</label><select name="nature" id="txnNature" onchange="updateTxnNature()">
        <option value="expense">Expense / Purchase of Asset</option>
        <option value="income">Other Income Received</option>
        <option value="transfer">Fund Transfer (Cash/Bank/UPI)</option>
        <option value="bankloan">Bank Term Loan / Cash Credit — other entry</option>
        <option value="advanced">Other / Advanced (any account)</option>
      </select></div>
    </div>
    <div class="row">
      <div class="field"><label>Debit Account *</label><select name="debit" id="txnDebit" required onchange="toggleNewExpenseField();guardTxnAccounts('debit')">${debitOpts.map((o,i)=>`<option value="${o.value}" ${i===0?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>
      <div class="field"><label>Credit Account *</label><select name="credit" id="txnCredit" required onchange="guardTxnAccounts('credit');guardTxnLoanField()">${creditOpts.map((o,i)=>`<option value="${o.value}" ${i===0?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>
    </div>
    <div class="field" id="txnNewExpenseField" style="display:none"><label>New Expense Head Name *</label><input name="newExpenseName" placeholder="e.g. Internet & Mobile Recharge"></div>
    <div class="hint" id="txnAccountWarning" style="display:none;color:var(--red)">Debit and credit accounts must be different — please choose two different heads.</div>
    <div class="row">
      <div class="field"><label>Amount ₹ *</label><input type="number" min="0.01" step="0.01" name="amount" required></div>
      <div class="field"><label>Member (optional)</label><select name="memberId" id="txnMember" onchange="guardTxnLoanField()"><option value="">—</option>${DB.members.filter(m=>m.status!=='Deleted').map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
    </div>
    <div class="field" id="txnLoanField" style="display:none"><label>Loan ID *</label><select name="loanId" id="txnLoanId"></select>
      <div class="hint">Required when the credit account is Member Loans or Interest Income — a repayment must always be attributed to one specific loan.</div></div>
    <div class="field"><label>Narration</label><input name="narration"></div>
    <button class="btn" type="submit" id="txnSubmitBtn">Post Voucher</button>
  </form>`);
}
function txnOptionsHTML(list, selectIdx){
  return list.map((o,i)=>`<option value="${o.value}" ${i===selectIdx?'selected':''}>${esc(o.label)}</option>`).join('');
}
function updateTxnNature(){
  const nature = (document.getElementById('txnNature')||{}).value;
  const debitSel = document.getElementById('txnDebit'), creditSel = document.getElementById('txnCredit');
  if(!debitSel||!creditSel) return;
  let debitOpts, creditOpts;
  if(nature==='expense'){
    debitOpts = DB.expenseCategories.map(c=>({value:'EXP_'+c,label:'Expense: '+c}))
      .concat([{value:'OTHER_ASSETS',label:accountLabel('OTHER_ASSETS')+' (Asset Purchase)'},{value:'__NEW__',label:'+ Add New Expense Head…'}]);
    creditOpts = FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)}));
  } else if(nature==='income'){
    debitOpts = FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)}));
    creditOpts = [{value:'FINE_INCOME',label:accountLabel('FINE_INCOME')},{value:'BANK_INTEREST',label:accountLabel('BANK_INTEREST')},{value:'DONATION_INCOME',label:accountLabel('DONATION_INCOME')},{value:'OTHER_INCOME',label:accountLabel('OTHER_INCOME')}];
  } else if(nature==='transfer'){
    debitOpts = FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)}));
    creditOpts = FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)}));
  } else if(nature==='bankloan'){
    // For ordinary Drawal/Repayment/Interest postings against a TL/CC facility, use "Bank Loan
    // to SHG" instead — that screen links the entry to the correct facility (so its due-reminder
    // banner and slab-wise interest tracking stay accurate) and fills the account number into the
    // narration automatically. This nature is for anything else that still needs to touch the
    // TL/CC liability accounts directly: a bank-levied CC processing/renewal fee debited straight
    // from the CC account, a correcting/adjustment entry, or a one-off charge with no facility-
    // specific Drawal/Repayment form of its own.
    debitOpts = [{value:'BANK_TL',label:accountLabel('BANK_TL')},{value:'BANK_CC',label:accountLabel('BANK_CC')},
      {value:'INTEREST_EXPENSE',label:accountLabel('INTEREST_EXPENSE')}].concat(FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)})));
    creditOpts = [{value:'BANK_TL',label:accountLabel('BANK_TL')},{value:'BANK_CC',label:accountLabel('BANK_CC')}].concat(FUND_ACCOUNTS.map(c=>({value:c,label:accountLabel(c)})));
  } else {
    const codes = allLedgerCodes();
    debitOpts = codes.map(c=>({value:c,label:accountLabel(c)}));
    creditOpts = codes.map(c=>({value:c,label:accountLabel(c)}));
  }
  debitSel.innerHTML = txnOptionsHTML(debitOpts, 0);
  creditSel.innerHTML = txnOptionsHTML(creditOpts, creditOpts.length>1?1:0);
  toggleNewExpenseField();
  guardTxnAccounts('debit');
  guardTxnLoanField();
}
function toggleNewExpenseField(){
  const debitSel = document.getElementById('txnDebit');
  const field = document.getElementById('txnNewExpenseField');
  if(field) field.style.display = (debitSel && debitSel.value==='__NEW__') ? '' : 'none';
}
function guardTxnLoanField(){
  const credit = (document.getElementById('txnCredit')||{}).value;
  const memberId = (document.getElementById('txnMember')||{}).value;
  const field = document.getElementById('txnLoanField'), sel = document.getElementById('txnLoanId');
  const needsLoan = credit==='MEMBER_LOANS' || credit==='INTEREST_INCOME';
  if(field) field.style.display = needsLoan ? '' : 'none';
  if(sel && needsLoan){
    const loans = memberId ? DB.loans.filter(l=>l.memberId===memberId && l.status!=='Closed') : DB.loans.filter(l=>l.status!=='Closed');
    sel.innerHTML = loans.length ? loans.map(l=>`<option value="${l.id}">${l.id} — ${esc(memberName(l.memberId))} (${esc(l.purpose||'')})</option>`).join('') : `<option value="">— select a member with an active loan —</option>`;
  }
}
function guardTxnAccounts(changed){
  const d = document.getElementById('txnDebit'), c = document.getElementById('txnCredit');
  const warn = document.getElementById('txnAccountWarning'), btn = document.getElementById('txnSubmitBtn');
  if(!d || !c) return;
  if(d.value===c.value){
    // Nudge whichever field the user did NOT just change onto the next different option, so they never stay stuck on the same head.
    const codes = allLedgerCodes();
    const other = changed==='debit' ? c : d;
    const idx = codes.indexOf(other.value);
    other.value = codes[(idx+1)%codes.length];
  }
  const same = d.value===c.value;
  warn.style.display = same ? 'block' : 'none';
  if(btn) btn.disabled = same;
}
function saveManualTxn(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  try{
    const data = Object.fromEntries(f.entries());
    if(data.debit==='__NEW__'){
      const name = (data.newExpenseName||'').trim();
      if(!name) throw new Error('Enter a name for the new expense head.');
      if(!DB.expenseCategories.includes(name)) DB.expenseCategories.push(name);
      data.debit = 'EXP_'+name;
    }
    if(data.debit===data.credit) throw new Error('Debit and credit accounts must differ.');
    if((data.credit==='MEMBER_LOANS' || data.credit==='INTEREST_INCOME') && !data.loanId){
      throw new Error('A '+(data.credit==='MEMBER_LOANS'?'principal':'interest')+' repayment must be attributed to a specific Loan ID — select the member first, then the loan.');
    }
    // A loan repayment posted here must never exceed what is actually outstanding/due — over-
    // posting is not allowed on any posting path, not just the Meeting wizard (which already
    // enforces this, with an audit-trailed Authorised Adjustment for a genuine exception). This
    // general voucher form has no such escape hatch by design: it is for entries the dedicated
    // screens don't cover, and a genuine authorised excess against a member's loan (an advance
    // payment, say) belongs in a meeting, where it is properly reasoned and recorded — never here.
    if(data.credit==='MEMBER_LOANS' && data.loanId){
      const amt = parseFloat(data.amount)||0;
      const outstanding = loanOutstanding(data.loanId).principal;
      if(amt > outstanding+0.5) throw new Error('This principal repayment ('+rupee(amt)+') exceeds loan '+data.loanId+'\'s outstanding balance ('+rupee(outstanding)+'). Over-posting is not allowed here — reduce the amount, or record a genuine authorised excess via Meetings (Authorised Adjustment).');
    }
    if(data.credit==='INTEREST_INCOME' && data.loanId){
      const amt = parseFloat(data.amount)||0;
      const loanForInterest = DB.loans.find(l=>l.id===data.loanId);
      const due = loanForInterest ? memberDueInfos(loanForInterest.memberId, data.date||todayStr()).find(d=>d.loan.id===data.loanId) : null;
      const ceiling = due ? due.totalInterestDue : 0;
      if(amt > ceiling+0.5) throw new Error('This interest payment ('+rupee(amt)+') exceeds the interest currently due on loan '+data.loanId+' ('+rupee(ceiling)+'). Over-posting is not allowed here — reduce the amount, or record a genuine authorised excess via Meetings (Authorised Adjustment).');
    }
    // Possible-duplicate check: an identical, un-reversed voucher (same date, debit, credit,
    // amount, and member/loan if given) already exists. This never blocks — a genuine second
    // payment on the same day for the same amount is entirely possible — it just stops and asks
    // for confirmation first, the same pattern already used in the Meeting wizard's review screen.
    const amt = parseFloat(data.amount)||0;
    const dupTxn = DB.transactions.find(t=>!t.reversed && !t.reversalOf && t.date===data.date && t.debit===data.debit && t.credit===data.credit
      && Math.abs(t.amount-amt)<0.5 && (t.memberId||'')===(data.memberId||'') && (t.loanId||'')===(data.loanId||''));
    if(dupTxn){
      PENDING_JV_DATA = data;
      showJVDuplicateConfirm(dupTxn);
      return false;
    }
    postJVData(data);
  }catch(e){ flash('error',e.message); render(); }
  return false;
}
// Shared by saveManualTxn (first attempt) and confirmJVDuplicate (after the user has confirmed
// a possible duplicate is intentional) — actually creates the transaction.
function postJVData(data){
  try{
    const typeByNature = {expense:'Expense', income:'Other Income', transfer:'Fund Transfer', advanced:'Journal'};
    data.type = typeByNature[data.nature] || 'Journal';
    postTxn(data);
    closeModal(); flash('ok','Voucher posted.'); render();
  }catch(e){ flash('error',e.message); render(); }
}
function showJVDuplicateConfirm(dupTxn){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Possible Duplicate Entry</h3>
    <div class="msg err">An identical, un-reversed entry already exists:<br>${fmtDate(dupTxn.date)} — ${esc(dupTxn.narration||dupTxn.type)} — ${rupee(dupTxn.amount)} (Voucher ${esc(dupTxn.voucherNo)}).<br>Post this one anyway only if it's genuinely a second, separate entry (e.g. a real second payment on the same day) — not the same entry typed in twice.</div>
    <div class="row" style="margin-top:10px">
      <button class="btn" onclick="confirmJVDuplicate()">Post Anyway</button>
      <button class="btn secondary" onclick="PENDING_JV_DATA=null; closeModal();">Cancel — Don't Post</button>
    </div>`, true);
}
function confirmJVDuplicate(){
  const data = PENDING_JV_DATA; PENDING_JV_DATA = null;
  if(!data) return;
  postJVData(data);
}
function doReverse(id){
  const reason = prompt('Reason for reversal (optional):','');
  try{ reverseTxn(id, reason||''); flash('ok','Transaction reversed.'); render(); }
  catch(e){ flash('error',e.message); render(); }
}

/* ============================================================ CASH / BANK BOOK */
function viewBook(code,title){
  let html = `<div class="section-title"><h2>${esc(title)}</h2><div class="row">${code==='BANK'?'<button class="btn secondary" onclick="bankInterestForm()">Record Bank Interest Credited</button>':''}<button class="btn secondary" onclick="depositToBankForm()">Transfer Funds</button></div></div>`;
  if(code==='UPI') html += `<div class="msg info">A UPI collection on the SHG's normal savings-account UPI ID settles directly into the linked Bank account — so new "Collect In: UPI" entries now post straight to the Bank Book (tagged "via UPI" in the narration) instead of landing here. This UPI Book only shows entries posted here before that change, plus this SHG's own bank account balance is what to reconcile against, not this figure. Use Transfer Funds above to move out any old balance shown below.</div>`;
  // Opening balance is posted as a real transaction (Debit Cash/Bank, Credit SHG Fund — see
  // postOpeningBalances), so it already appears in the transaction loop below. Starting the
  // running balance at DB.settings.openingCash/openingBank here would double-count it.
  let bal = 0;
  const rows = [];
  DB.transactions.filter(t=>t.debit===code||t.credit===code).sort((a,b)=>a.date<b.date?-1:1).forEach(t=>{
    const isDr = t.debit===code;
    bal += isDr? t.amount : -t.amount;
    rows.push([fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isDr?rightCell(rupee(t.amount)):'', !isDr?rightCell(rupee(t.amount)):'', rightCell(rupee(bal))]);
  });
  html += `<div class="grid cols2">${stat('Closing Balance', rupee(bal))}${stat('Entries', rows.length)}</div>`;
  html += `<div class="card">${tbl(['Date','Voucher','Particulars','Receipts (Dr)','Payments (Cr)','Balance'], rows)}</div>`;
  return html;
}

/* ============================================================ GENERAL LEDGER */
function viewLedger(){
  let html = `<div class="section-title"><h2>General Ledger</h2></div>`;
  const codes = allLedgerCodes();
  html += `<div class="card"><label>Select Account</label><select id="ledgerAcct" onchange="render()" style="max-width:340px">${codes.map(c=>`<option value="${c}" ${ (window.__ledgerSel||codes[0])===c?'selected':''}>${accountLabel(c)}</option>`).join('')}</select></div>`;
  const sel = document.getElementById && document.getElementById('ledgerAcct') ? document.getElementById('ledgerAcct').value : (window.__ledgerSel||codes[0]);
  window.__ledgerSel = sel;
  // Opening balance for Cash/Bank is a real posted transaction (see postOpeningBalances) and
  // will appear naturally in the loop below — seeding bal from settings here would double-count it.
  let bal = 0;
  const type = accountType(sel);
  const normalDebit = (type==='asset'||type==='expense');
  const rows = [];
  DB.transactions.filter(t=>t.debit===sel||t.credit===sel).sort((a,b)=>a.date<b.date?-1:1).forEach(t=>{
    const isDr = t.debit===sel;
    if(normalDebit) bal += isDr? t.amount : -t.amount; else bal += isDr? -t.amount : t.amount;
    rows.push([fmtDate(t.date), t.voucherNo, esc(t.narration||t.type), isDr?rightCell(rupee(t.amount)):'', !isDr?rightCell(rupee(t.amount)):'', rightCell(rupee(bal))]);
  });
  html += `<div class="card"><h3>${accountLabel(sel)}</h3>${tbl(['Date','Voucher','Particulars','Debit','Credit','Balance'],rows)}</div>`;
  return html;
}

/* ============================================================ TRIAL BALANCE */
// Central Trial Balance calculation — every screen that needs a debit/credit total
// (Trial Balance view, Data Quality, Month-End Closing) reads from this single function.
function generateTrialBalance(){
  const codes = allLedgerCodes();
  let totalDr=0, totalCr=0;
  const rows = codes.map(c=>{
    const type = accountType(c);
    const normalDebit = (type==='asset'||type==='expense');
    const bal = accountBalance(c);
    const dr = normalDebit ? Math.max(bal,0) : Math.max(-bal,0);
    const cr = normalDebit ? Math.max(-bal,0) : Math.max(bal,0);
    totalDr+=dr; totalCr+=cr;
    return {code:c, label:accountLabel(c), dr, cr};
  }).filter(r=>r.dr || r.cr);
  return {rows, totalDr:Math.round(totalDr*100)/100, totalCr:Math.round(totalCr*100)/100, diff: Math.round((totalDr-totalCr)*100)/100};
}
function viewTrialBalance(){
  let html = `<div class="section-title"><h2>Trial Balance</h2><div class="row"><span class="hint" style="align-self:center">As on ${fmtDate(todayStr())}</span><button class="btn secondary small" onclick="shareTrialBalance()">Share</button></div></div>`;
  const tb = generateTrialBalance();
  const rows = tb.rows.map(r=>[r.label, rightCell(r.dr?rupee(r.dr):''), rightCell(r.cr?rupee(r.cr):'')]);
  html += `<div class="card">${tbl(['Account Head','Debit','Credit'], rows.concat([['<b>TOTAL</b>', rightCell('<b>'+rupee(tb.totalDr)+'</b>'), rightCell('<b>'+rupee(tb.totalCr)+'</b>')]]))}</div>`;
  html += tb.diff===0 ? `<div class="msg ok">Trial Balance is matched. Total Debit = Total Credit.</div>` :
    `<div class="msg err">Trial Balance does NOT match. Difference: ${rupee(Math.abs(tb.diff))}. This should not normally occur since every voucher enforces equal debit and credit — check for data import issues.</div>`;
  const lines = [(DB.profile.name||'SHG')+' — Trial Balance as on '+fmtDate(todayStr()), ''];
  tb.rows.forEach(r=> lines.push(r.label+': Dr '+rupee(r.dr)+' / Cr '+rupee(r.cr)));
  lines.push(''); lines.push('Total: Dr '+rupee(tb.totalDr)+' / Cr '+rupee(tb.totalCr));
  window.__trialBalanceShareText = lines.join('\n');
  return html;
}
function shareTrialBalance(){ shareText((DB.profile.name||'SHG')+' — Trial Balance', window.__trialBalanceShareText||'Not generated yet.'); }

/* ============================================================ FINANCIAL STATEMENTS */
function incomeExpenditure(from,to){
  const codes = allLedgerCodes();
  let income=0, expenditure=0;
  codes.forEach(c=>{
    const type = accountType(c);
    if(type==='income') income += (ledgerMovement(c,{fromDate:from,upToDate:to}).cr - ledgerMovement(c,{fromDate:from,upToDate:to}).dr);
    if(type==='expense') expenditure += (ledgerMovement(c,{fromDate:from,upToDate:to}).dr - ledgerMovement(c,{fromDate:from,upToDate:to}).cr);
  });
  return {income, expenditure, surplus: income-expenditure};
}
function viewStatements(){
  let html = `<div class="section-title"><h2>Financial Statements</h2><div class="row"><span class="hint" style="align-self:center">Financial Year from ${fmtDate(fyStart())}</span><button class="btn secondary small" onclick="shareStatements()">Share</button></div></div>`;
  html += `<div class="msg info">Income &amp; Expenditure Account and Balance Sheet are presented in the classic Indian "T" (Dr/Cr — Liabilities/Assets) format commonly used for Not-for-Profit Organisations and Societies, as recommended in ICAI's guidance for NPO accounting.</div>`;
  const from = fyStart(), to = todayStr();
  const codes = allLedgerCodes();

  // --- Receipts & Payments Account ---
  let receipts=0, payments=0;
  DB.transactions.filter(t=>t.date>=from && t.date<=to && !t.reversed && !t.reversalOf).forEach(t=>{
    if(['CASH','BANK'].includes(t.debit) && !['CASH','BANK'].includes(t.credit)) receipts += t.amount;
    if(['CASH','BANK'].includes(t.credit) && !['CASH','BANK'].includes(t.debit)) payments += t.amount;
  });
  html += `<div class="card"><h3>Receipts &amp; Payments Account (${fmtDate(from)} to ${fmtDate(to)})</h3>
    <div class="grid cols2">${stat('Total Receipts', rupee(receipts))}${stat('Total Payments', rupee(payments))}</div></div>`;

  // --- Income & Expenditure Account (ICAI horizontal Dr/Cr format) ---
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
  const ieSurplus = Math.round((totalIncome-totalExpenditure)*100)/100;
  const drRows = expenseLines.map(x=>['To '+x.label, rightCell(rupee(x.amt))]);
  const crRows = incomeLines.map(x=>['By '+x.label, rightCell(rupee(x.amt))]);
  if(ieSurplus>0) drRows.push(['To Excess of Income over Expenditure (transferred to Capital Fund)', rightCell('<b>'+rupee(ieSurplus)+'</b>')]);
  if(ieSurplus<0) crRows.push(['By Excess of Expenditure over Income (transferred to Capital Fund)', rightCell('<b>'+rupee(Math.abs(ieSurplus))+'</b>')]);
  const ieTotal = Math.round((totalExpenditure + Math.max(0,ieSurplus))*100)/100; // == totalIncome + max(0,-ieSurplus)
  while(drRows.length<crRows.length) drRows.push(['','']);
  while(crRows.length<drRows.length) crRows.push(['','']);
  html += `<div class="card"><h3>Income &amp; Expenditure Account for the year ${fmtDate(from)} to ${fmtDate(to)}</h3>
    <div class="tablewrap"><table><thead><tr><th>Expenditure</th><th>Amount</th><th>Income</th><th>Amount</th></tr></thead><tbody>
      ${drRows.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(crRows[i][0])}</td><td class="num">${crRows[i][1]?crRows[i][1].slice(3):''}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(ieTotal)}</b></td></tr>
    </tbody></table></div>
    ${(!expenseLines.length && !incomeLines.length) ? '<div class="empty">No income or expenditure recorded for this period.</div>' : ''}
    <p class="hint" style="margin-top:8px">Loan principal disbursed and repaid, savings deposits/withdrawals, and CIF receipts are balance-sheet items (assets/liabilities), not income or expenditure, and are excluded here as per standard practice.</p>
  </div>`;

  // --- Balance Sheet (ICAI horizontal Liabilities/Assets format) ---
  const cash = accountBalance('CASH'), bank = accountBalance('BANK'), upi = accountBalance('UPI');
  const loansOut = DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0);
  const otherAssets = accountBalance('OTHER_ASSETS');
  const corpus = calculateCorpus();
  const savings = corpus.savings, cif = corpus.cif, capitalFund = corpus.capitalFund, revolvingFund = corpus.revolvingFund;
  const otherLiab = accountBalance('OTHER_LIABILITIES');
  const bankTL = accountBalance('BANK_TL'), bankCC = accountBalance('BANK_CC');
  const assetRows = [
    ['Cash in Hand', rightCell(rupee(cash))],
    ['Bank Balance', rightCell(rupee(bank))],
    ['UPI Balance', rightCell(rupee(upi))],
    ['Loans to Members (Outstanding)', rightCell(rupee(loansOut))],
    ['Other Assets', rightCell(rupee(otherAssets))]
  ];
  const liabRows = [
    ['Capital Fund / General Fund', rightCell(rupee(capitalFund))],
    ['  (Opening balance + cumulative surplus/deficit)', ''],
    ['Community Investment Fund (CIF)', rightCell(rupee(cif))],
    ['Revolving Fund (RF)', rightCell(rupee(revolvingFund))],
    ['Members Savings', rightCell(rupee(savings))],
    ['Bank Term Loan (TL) Payable', rightCell(rupee(bankTL))],
    ['Bank Cash Credit (CC) Payable', rightCell(rupee(bankCC))],
    ['Other Liabilities', rightCell(rupee(otherLiab))]
  ];
  const totalAssets = Math.round((cash+bank+upi+loansOut+otherAssets)*100)/100;
  const totalLiabilities = Math.round((capitalFund+cif+revolvingFund+savings+bankTL+bankCC+otherLiab)*100)/100;
  let liabDisplay = liabRows.slice(); let assetDisplay = assetRows.slice();
  while(liabDisplay.length<assetDisplay.length) liabDisplay.push(['','']);
  while(assetDisplay.length<liabDisplay.length) assetDisplay.push(['','']);
  html += `<div class="card"><h3>Balance Sheet as on ${fmtDate(to)}</h3>
    <div class="tablewrap"><table><thead><tr><th>Liabilities</th><th>Amount</th><th>Assets</th><th>Amount</th></tr></thead><tbody>
      ${liabDisplay.map((r,i)=>`<tr><td>${esc(r[0])}</td><td class="num">${r[1]?r[1].slice(3):''}</td><td>${esc(assetDisplay[i][0])}</td><td class="num">${assetDisplay[i][1]?assetDisplay[i][1].slice(3):''}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="num"><b>${rupee(totalLiabilities)}</b></td><td><b>Total</b></td><td class="num"><b>${rupee(totalAssets)}</b></td></tr>
    </tbody></table></div>`;
  const bsDiff = Math.round((totalAssets-totalLiabilities)*100)/100;
  html += bsDiff===0 ? `<div class="msg ok" style="margin-top:10px">Balance Sheet is balanced (Total Liabilities = Total Assets).</div>` :
    `<div class="msg err" style="margin-top:10px">Balance Sheet difference of ${rupee(Math.abs(bsDiff))} detected — see Data Quality Check.</div>`;
  html += `</div>`;

  html += `<div class="card"><h3>Notes to Accounts</h3>
    <p><b>Note 1 — Composition of Corpus</b></p>
    ${tbl(['Particulars','Amount'],[
      ['Members Savings', rightCell(rupee(savings))],
      ['Capital Fund / General Fund', rightCell(rupee(capitalFund))],
      ['Revolving Fund (RF)', rightCell(rupee(revolvingFund))],
      ['<b>Total Corpus</b>', rightCell('<b>'+rupee(corpus.total)+'</b>')]
    ])}
    <p class="hint" style="margin-top:6px">Corpus is the SHG's own internal fund base — members savings plus accumulated surplus (Capital Fund) plus Revolving Fund — used for internal lending and as the basis for bank credit-linkage eligibility (see Bank Loan Application). Community Investment Fund (CIF), Bank Term Loan/Cash Credit (TL/CC) and Other Liabilities are external <b>borrowed</b> funds, not part of Corpus even though CIF is itself re-lent to members — see Note 2 below.</p>
    <p style="margin-top:14px"><b>Note 2 — Borrowings (External Funds)</b></p>
    ${tbl(['Particulars','Amount'],[
      ['Community Investment Fund (CIF)', rightCell(rupee(cif))],
      ['Bank Term Loan (TL) Payable', rightCell(rupee(bankTL))],
      ['Bank Cash Credit (CC) Payable', rightCell(rupee(bankCC))],
      ['Other Liabilities', rightCell(rupee(otherLiab))],
      ['<b>Total Borrowings</b>', rightCell('<b>'+rupee(Math.round((cif+bankTL+bankCC+otherLiab)*100)/100)+'</b>')]
    ])}
    <p class="hint" style="margin-top:6px">These are funds borrowed from outside the group (the Village Organisation/CLF for CIF, the bank for TL/CC) and are shown as liabilities in the Balance Sheet above, separately from Corpus.</p>
  </div>`;

  // Plain-text version for the Share button — same figures as above, nothing recalculated.
  const shareLines = [];
  shareLines.push((DB.profile.name||'SHG')+' — Financial Statements');
  shareLines.push('Financial Year: '+fmtDate(from)+' to '+fmtDate(to));
  shareLines.push('');
  shareLines.push('RECEIPTS & PAYMENTS ACCOUNT');
  shareLines.push('Total Receipts: '+rupee(receipts));
  shareLines.push('Total Payments: '+rupee(payments));
  shareLines.push('');
  shareLines.push('INCOME & EXPENDITURE ACCOUNT');
  incomeLines.forEach(x=>shareLines.push('  By '+x.label+': '+rupee(x.amt)));
  expenseLines.forEach(x=>shareLines.push('  To '+x.label+': '+rupee(x.amt)));
  shareLines.push('  '+(ieSurplus>=0?'Excess of Income over Expenditure':'Excess of Expenditure over Income')+': '+rupee(Math.abs(ieSurplus)));
  shareLines.push('');
  shareLines.push('BALANCE SHEET as on '+fmtDate(to));
  shareLines.push('Liabilities:');
  shareLines.push('  Capital Fund/General Fund: '+rupee(capitalFund));
  shareLines.push('  CIF: '+rupee(cif));
  shareLines.push('  Revolving Fund: '+rupee(revolvingFund));
  shareLines.push('  Members Savings: '+rupee(savings));
  shareLines.push('  Bank Term Loan (TL) Payable: '+rupee(bankTL));
  shareLines.push('  Bank Cash Credit (CC) Payable: '+rupee(bankCC));
  shareLines.push('  Other Liabilities: '+rupee(otherLiab));
  shareLines.push('  Total: '+rupee(totalLiabilities));
  shareLines.push('Assets:');
  shareLines.push('  Cash in Hand: '+rupee(cash));
  shareLines.push('  Bank Balance: '+rupee(bank));
  shareLines.push('  UPI Balance: '+rupee(upi));
  shareLines.push('  Loans to Members: '+rupee(loansOut));
  shareLines.push('  Other Assets: '+rupee(otherAssets));
  shareLines.push('  Total: '+rupee(totalAssets));
  shareLines.push('');
  shareLines.push('Note 1 — Total Corpus: '+rupee(corpus.total)+' (Savings '+rupee(savings)+' + Capital Fund '+rupee(capitalFund)+' + Revolving Fund '+rupee(revolvingFund)+')');
  shareLines.push('Note 2 — Total Borrowings (external funds, not part of Corpus): '+rupee(Math.round((cif+bankTL+bankCC+otherLiab)*100)/100)+' (CIF '+rupee(cif)+' + Bank TL '+rupee(bankTL)+' + Bank CC '+rupee(bankCC)+' + Other Liabilities '+rupee(otherLiab)+')');
  window.__statementsShareText = shareLines.join('\n');
  return html;
}
function shareStatements(){
  shareText((DB.profile.name||'SHG')+' — Financial Statements', window.__statementsShareText || 'Financial statements not yet generated — open Financial Statements first.');
}

/* ============================================================ BANK RECONCILIATION */
// Bank Reconciliation Statement (BRS), starting from Balance as per Books (always shown
// automatically — it's just accountBalance('BANK'), never entered separately) and reconciling it
// to the actual Bank Statement Balance via a running list of unreconciled items: cheques issued
// but not yet presented, cheques/deposits not yet credited by the bank, bank charges/interest the
// bank has recorded but the books haven't, etc. The items list is saved in DB.bankRecon so it
// persists across visits (an outstanding cheque doesn't just vanish on refresh) until cleared.
const RECON_ITEM_TYPES = [
  {key:'chequeIssuedNotPresented', label:'Cheque/Payment Issued, Not Yet Presented', sign:+1},
  {key:'depositNotCredited', label:'Cheque/Deposit Sent to Bank, Not Yet Credited', sign:-1},
  {key:'bankChargesNotInBooks', label:'Bank Charges Debited by Bank, Not Yet in Books', sign:-1},
  {key:'bankInterestNotInBooks', label:'Interest Credited by Bank, Not Yet in Books', sign:+1},
  {key:'other', label:'Other Unreconciled Item', sign:+1}
];
function reconItemTypeLabel(key){ const t=RECON_ITEM_TYPES.find(x=>x.key===key); return t?t.label:key; }
// Balance as per Books + (cheques issued not presented) − (deposits not credited) −
// (bank charges not in books) + (bank interest not in books) [+/− any "Other" item as entered]
// = Balance as per Bank Statement, once every real timing difference has been listed.
function computeBankRecon(){
  const bookBal = accountBalance('BANK');
  const items = DB.bankRecon.items||[];
  let adjustment = 0;
  items.forEach(it=>{ const t=RECON_ITEM_TYPES.find(x=>x.key===it.type)||RECON_ITEM_TYPES[RECON_ITEM_TYPES.length-1]; adjustment += t.sign*it.amount; });
  adjustment = Math.round(adjustment*100)/100;
  const derivedBankBalance = Math.round((bookBal+adjustment)*100)/100;
  const statementBalance = DB.bankRecon.statementBalance||0;
  const diff = Math.round((derivedBankBalance-statementBalance)*100)/100;
  return { bookBal, items, adjustment, derivedBankBalance, statementBalance, diff, tallies: Math.abs(diff)<0.5 };
}
function viewReconciliation(){
  let html = `<div class="section-title"><h2>Bank Reconciliation</h2></div>`;
  html += `<div class="msg info">Balance as per Books is always shown automatically (it's this app's own Bank account balance — never entered separately). Add every timing difference between the books and the bank statement below; once all of them are listed, the derived figure should tally exactly with the actual Bank Statement Balance.</div>`;
  const r = computeBankRecon();
  html += `<div class="card"><div class="grid cols2">
    ${stat('Balance as per Books (automatic)', rupee(r.bookBal))}
    <div class="field"><label>Balance as per Bank Statement ₹</label><input type="number" step="0.01" value="${DB.bankRecon.statementBalance||0}" onchange="updateReconStatementBalance(this.value)"></div>
  </div>
  <div class="field" style="max-width:220px;margin-top:6px"><label>Statement Date</label><input type="date" value="${esc(DB.bankRecon.statementDate||todayStr())}" onchange="DB.bankRecon.statementDate=this.value;render()"></div></div>`;

  html += `<div class="card"><h3>Unreconciled Items</h3>
    ${r.items.length ? tbl(['Type','Description','Amount','Effect',''], r.items.map((it,i)=>{
      const t=RECON_ITEM_TYPES.find(x=>x.key===it.type)||RECON_ITEM_TYPES[RECON_ITEM_TYPES.length-1];
      return [reconItemTypeLabel(it.type), esc(it.description||'—'), rightCell(rupee(it.amount)), (t.sign>0?'+':'−')+rupee(it.amount), `<button class="btn small danger" onclick="removeReconItem(${i})">Remove</button>`];
    })) : `<div class="empty">No unreconciled items added yet.</div>`}
    <form onsubmit="return addReconItem(event)" style="margin-top:10px">
      <div class="row">
        <div class="field"><label>Type</label><select name="type">${RECON_ITEM_TYPES.map(t=>`<option value="${t.key}">${esc(t.label)}</option>`).join('')}</select></div>
        <div class="field"><label>Description</label><input name="description" placeholder="e.g. Cheque #123 to XYZ Supplier"></div>
        <div class="field"><label>Amount ₹</label><input type="number" min="0.01" step="0.01" name="amount" required></div>
      </div>
      <button class="btn secondary" type="submit">+ Add Item</button>
    </form>
  </div>`;

  html += `<div class="card"><h3>Reconciliation Summary</h3>
    <div class="grid cols2">
      ${stat('Balance as per Books', rupee(r.bookBal))}
      ${stat('Net Adjustment (all items above)', (r.adjustment>=0?'+':'')+rupee(r.adjustment))}
      ${stat('Derived Bank Balance', '<b>'+rupee(r.derivedBankBalance)+'</b>')}
      ${stat('Balance as per Bank Statement', rupee(r.statementBalance))}
    </div>
    <div class="msg ${r.tallies?'ok':'err'}" style="margin-top:10px">${r.tallies ? 'Reconciled — the derived bank balance matches the Bank Statement Balance exactly.' : 'NOT reconciled yet — difference of '+rupee(Math.abs(r.diff))+'. Check for a missing item (an unposted bank charge/interest, an uncleared cheque, or a wrong amount above) or verify the Bank Statement Balance entered.'}</div>
    ${r.tallies && r.items.length ? `<button class="btn" style="margin-top:10px" onclick="saveReconciliation()">Save this Reconciliation to History</button>` : ''}
  </div>`;

  const hist = (DB.bankRecon.history||[]).slice().reverse();
  html += `<div class="card"><h3>Reconciliation History</h3>${hist.length ? tbl(['Date','Balance as per Books','Balance as per Bank','Items','Status'],
    hist.map(h=>[fmtDate(h.savedAt.slice(0,10)), rightCell(rupee(h.bookBal)), rightCell(rupee(h.statementBalance)), h.itemCount, badge('Reconciled','green')])) : `<div class="empty">No reconciliation saved yet.</div>`}</div>`;
  return html;
}
function updateReconStatementBalance(v){ DB.bankRecon.statementBalance = parseFloat(v)||0; render(); }
function addReconItem(ev){
  ev.preventDefault(); const f=new FormData(ev.target);
  const amount = parseFloat(f.get('amount'))||0;
  if(amount<=0){ flash('error','Amount must be greater than zero.'); render(); return false; }
  DB.bankRecon.items.push({type:f.get('type'), description:(f.get('description')||'').trim(), amount});
  render(); return false;
}
function removeReconItem(i){ DB.bankRecon.items.splice(i,1); render(); }
function saveReconciliation(){
  const r = computeBankRecon();
  if(!r.tallies){ flash('error','Cannot save — the reconciliation does not tally yet.'); render(); return; }
  DB.bankRecon.history.push({savedAt: nowStamp(), bookBal:r.bookBal, statementBalance:r.statementBalance, itemCount:r.items.length, statementDate: DB.bankRecon.statementDate||todayStr()});
  logAudit('BANK_RECONCILIATION', 'Bank reconciled — Books '+rupee(r.bookBal)+' = Bank Statement '+rupee(r.statementBalance)+' ('+r.items.length+' item(s))');
  // Once reconciled and saved, the outstanding items have served their purpose (they were exactly
  // what explained today's gap) — clear them so next time starts from a clean list, same as a
  // real BRS being redone each period; the SAVED history keeps the permanent record.
  DB.bankRecon.items = [];
  flash('ok','Reconciliation saved. Item list cleared for the next reconciliation.'); render();
}

/* ============================================================ DATA QUALITY */
// Every issue below carries a `fix` — a concrete, actionable next step in plain language, not
// just a description of what's wrong — so a mismatch is never just flagged, it also tells the
// user exactly what to do about it (surfaced both here in Data Quality Check and in the
// post-entry auto-check banner in render()).
function runDataQuality(){
  const issues = [];
  // negative balances
  if(accountBalance('CASH')<0) issues.push({sev:'red', text:'Cash balance is negative.', fix:'Open Cash Book and find which entry pushed cash below zero — usually an expense/withdrawal/deposit posted before the cash to cover it was actually received. Correct or reverse that entry.'});
  if(accountBalance('BANK')<0) issues.push({sev:'red', text:'Bank balance is negative.', fix:'Open Bank Book and find which entry pushed the bank balance below zero — usually a withdrawal, loan drawal or repayment recorded before a deposit that should have preceded it. Correct or reverse that entry.'});
  if(accountBalance('UPI')<0) issues.push({sev:'red', text:'UPI balance is negative.', fix:'Check recent UPI transactions for one posted out of order or for the wrong amount, and reverse or correct it.'});
  // trial balance (reuses the same central calculation as the Trial Balance screen)
  if(generateTrialBalance().diff !== 0) issues.push({sev:'red', text:'Trial Balance does not match.', fix:'This should never happen since every voucher enforces equal debit and credit at posting — it usually means a backup was restored over live data, or the data file was edited outside the app. Open Trial Balance to see the exact difference, or restore your last known-good backup.'});
  // Sub-ledger vs control account: the total of the individual member / loan / CIF accounts must
  // equal the control account in the books. A difference means some entry is not attributed.
  (function(){
    const memberSet = new Set(DB.members.map(m=>m.id)), loanSet = new Set(DB.loans.map(l=>l.id)), cifSet = new Set(DB.cif.map(c=>c.id));
    [['MEMBER_SAVINGS','memberId',memberSet,'Members Savings','member'],['MEMBER_LOANS','loanId',loanSet,'Member Loans','loan'],['CIF','cifId',cifSet,'CIF','CIF tranche']].forEach(([code,field,set,label,what])=>{
      const control = accountBalance(code);
      let sub = 0; set.forEach(id=>{ const o={}; o[field]=id; sub += accountBalance(code,o); });
      const d = Math.round((control-sub)*100)/100;
      if(Math.abs(d) >= 0.5){
        const bad = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && (t.debit===code||t.credit===code) && (!t[field] || !set.has(t[field]))).map(t=>t.id);
        issues.push({sev:'red', text:label+' total ('+rupee(control)+') does not match the sum of individual '+what+' accounts ('+rupee(sub)+') — difference '+rupee(d)+'.', fix:'Some '+label+' entry is not linked to a '+what+'. Use the Fix button to reverse the unlinked entry, then post it again against the correct '+what+'.', rev: bad.length?bad.slice(-3):undefined, go: bad.length?undefined:'dataquality', goLabel:'Data Quality Check'});
      }
    });
    // Bank statement difference — only once a statement balance has actually been entered
    const rc = computeBankRecon();
    if(rc.statementBalance && !rc.tallies) issues.push({sev:'red', text:'Statement balance differs from the books by '+rupee(rc.diff)+' (Bank Reconciliation).', fix:'Open Bank Reconciliation and add each timing difference (cheque not cleared, bank charge, interest) until the difference becomes zero.', go:'reconciliation', goLabel:'Bank Reconciliation', noBlock:true});
  })();
  // duplicate members
  const seen = {};
  DB.members.forEach(m=>{ const key=(m.name||'').trim().toLowerCase()+'|'+(m.fatherHusband||'').trim().toLowerCase();
    if(key.trim()!=='|'){ if(seen[key]) issues.push({sev:'amber', text:'Possible duplicate member: '+m.name, fix:'Open Members and compare the two records with this name/father-husband combination — if one is a genuine duplicate, keep the one with real transaction history and do not post any further entries against the other.'}); seen[key]=true; } });
  // missing mandatory fields
  DB.members.forEach(m=>{ if(!m.mobile) issues.push({sev:'amber', text:'Member '+m.name+' has no mobile number on file.', fix:'Open '+m.name+'\'s member record and fill in the mobile number.'}); });
  if(!DB.profile.name) issues.push({sev:'red', text:'SHG Profile: name is not set.', fix:'Open SHG Profile and fill in the SHG\'s name — several reports and the grading screens depend on it.'});
  if(!DB.profile.banks || !DB.profile.banks.length) issues.push({sev:'amber', text:'No bank account recorded in SHG Profile.', fix:'Open SHG Profile and add the SHG\'s bank account — needed for Bank Book, deposits and grading.'});
  // loan issues — every check operates on one Loan ID at a time, never a member-level merge
  const loanIdCounts = {};
  const memberIdSetEarly = new Set(DB.members.map(m=>m.id));
  DB.loans.forEach(l=>{
    if(!l.memberId) issues.push({sev:'red', text:'Loan '+l.id+' has no Member ID linked to it.', fix:'Open Loan Register, find '+l.id+', and correct the member it should be linked to.'});
    else if(!memberIdSetEarly.has(l.memberId)) issues.push({sev:'red', text:'Loan '+l.id+' is linked to a member that no longer exists.', fix:'Open Loan Register, find '+l.id+', and either relink it to the correct existing member, or restore the deleted member record.'});
    if(!l.principal || l.principal<=0) issues.push({sev:'red', text:'Loan '+l.id+' has no valid principal amount.', fix:'Open Loan Register and correct the principal amount recorded for '+l.id+'.'});
    if(!l.disbursementDate || isNaN(new Date(l.disbursementDate+'T00:00:00').getTime())) issues.push({sev:'red', text:'Loan '+l.id+' has a missing or invalid disbursement date.', fix:'Open Loan Register and set a valid disbursement date for '+l.id+'.'});
    if(!l.interestRate && l.interestRate!==0) issues.push({sev:'amber', text:'Loan '+l.id+' has no interest rate set.', fix:'Open Loan Register and set the agreed interest rate (% p.a.) for '+l.id+'.'});
    if(l.interestRate<0) issues.push({sev:'red', text:'Loan '+l.id+' has a negative interest rate.', fix:'Open Loan Register and correct the interest rate for '+l.id+' — it cannot be negative.'});
    if(!['Weekly','Fortnightly','Monthly'].includes(l.frequency||'Monthly')) issues.push({sev:'amber', text:'Loan '+l.id+' has an unrecognised repayment frequency.', fix:'Open Loan Register and set the repayment frequency for '+l.id+' to Weekly, Fortnightly or Monthly.'});
    if(!l.instalments || l.instalments<1) issues.push({sev:'red', text:'Loan '+l.id+' has an invalid number of instalments.', fix:'Open Loan Register and correct the number of instalments for '+l.id+' — it must be at least 1.'});
    // loanOutstanding() itself clamps to zero (Math.max(0, ...)), so checking its return value
    // here could never fire — it was dead code. Checking the raw, unclamped ledger balance
    // instead actually catches the real problem: more principal recorded as repaid than was
    // ever disbursed against this loan (a duplicate or misposted repayment).
    const rawLoanBalance = accountBalance('MEMBER_LOANS',{loanId:l.id});
    if(rawLoanBalance<-0.5) issues.push({sev:'red', text:'Loan '+l.id+' has been repaid '+rupee(Math.abs(rawLoanBalance))+' more than its recorded principal — check for a duplicate or misposted repayment.', fix:'Open the Loan Ledger for '+l.id+' and look for a repayment posted twice, or for the wrong loan — reverse the extra/wrong entry via Journal Voucher → Reverse.'});
    loanIdCounts[l.id] = (loanIdCounts[l.id]||0)+1;
    // Cross-check: outstanding from the ledger must agree with outstanding derived from the
    // loan's own schedule — these are two different views of the same data (item 16/17); if
    // they ever disagree it signals a genuine bug rather than a normal data-entry issue.
    const schedule = generateLoanSchedule(l.id);
    const scheduleOutstanding = Math.max(0, Math.round((l.principal - schedule.reduce((s,r)=>s+r.principalPaid,0))*100)/100);
    if(Math.abs(scheduleOutstanding - loanOutstanding(l.id).principal) > 1) issues.push({sev:'red', text:'Loan '+l.id+': ledger balance and repayment schedule disagree — data may need review.', fix:'Open the Loan Ledger for '+l.id+' and compare it against the Repayment Schedule tab — look for a repayment posted against the wrong loan or with the wrong amount.'});
  });
  Object.keys(loanIdCounts).forEach(id=>{ if(loanIdCounts[id]>1) issues.push({sev:'red', text:'Duplicate Loan ID detected: '+id+' appears more than once.', fix:'This points to a corrupted import/restore — re-check the source file, or contact support before posting anything further against '+id+'.'}); });
  // CIF tranches — same category of checks as loans, since CIF is now a loan sub-ledger too.
  const cifIdCounts = {};
  DB.cif.forEach(c=>{
    if(!c.amount || c.amount<=0) issues.push({sev:'red', text:'CIF '+c.id+' has no valid amount.', fix:'Open CIF and correct the amount recorded for '+c.id+'.'});
    if(!c.date || isNaN(new Date(c.date+'T00:00:00').getTime())) issues.push({sev:'red', text:'CIF '+c.id+' has a missing or invalid date.', fix:'Open CIF and set a valid receipt date for '+c.id+'.'});
    if(c.rate<0) issues.push({sev:'red', text:'CIF '+c.id+' has a negative interest rate.', fix:'Open CIF and correct the interest rate for '+c.id+' — it cannot be negative.'});
    if(!c.period || c.period<1) issues.push({sev:'red', text:'CIF '+c.id+' has an invalid repayment period.', fix:'Open CIF and correct the repayment period (number of instalments) for '+c.id+'.'});
    cifIdCounts[c.id] = (cifIdCounts[c.id]||0)+1;
  });
  Object.keys(cifIdCounts).forEach(id=>{ if(cifIdCounts[id]>1) issues.push({sev:'red', text:'Duplicate CIF ID detected: '+id+' appears more than once.', fix:'This points to a corrupted import/restore — re-check the source file, or contact support before posting anything further against '+id+'.'}); });
  // orphan transactions: a loanId or memberId that no longer matches any real record
  const loanIdSet = new Set(DB.loans.map(l=>l.id)), memberIdSet = new Set(DB.members.map(m=>m.id)), cifIdSet = new Set(DB.cif.map(c=>c.id));
  DB.transactions.forEach(t=>{
    if(t.loanId && !loanIdSet.has(t.loanId)) issues.push({sev:'red', text:'Transaction '+t.voucherNo+' references loan '+t.loanId+', which no longer exists.', fix:'Open Transactions/Vouchers, find '+t.voucherNo+', and reverse it via Journal Voucher → Reverse (it can no longer be attributed to a real loan).'});
    if(t.cifId && !cifIdSet.has(t.cifId)) issues.push({sev:'red', text:'Transaction '+t.voucherNo+' references CIF '+t.cifId+', which no longer exists.', fix:'Open Transactions/Vouchers, find '+t.voucherNo+', and reverse it via Journal Voucher → Reverse (it can no longer be attributed to a real CIF tranche).'});
    if(t.memberId && !memberIdSet.has(t.memberId)) issues.push({sev:'red', text:'Transaction '+t.voucherNo+' references a member that no longer exists.', fix:'Open Transactions/Vouchers, find '+t.voucherNo+', and reverse it, or restore the deleted member record.'});
    // A repayment/interest transaction's memberId must match the loan it's tagged against.
    if(t.loanId && t.memberId && (t.credit==='MEMBER_LOANS'||t.credit==='INTEREST_INCOME')){
      const loan = DB.loans.find(l=>l.id===t.loanId);
      if(loan && loan.memberId!==t.memberId) issues.push({sev:'red', text:'Transaction '+t.voucherNo+' posts to loan '+t.loanId+' but that loan belongs to a different member.', fix:'Open Transactions/Vouchers, find '+t.voucherNo+', reverse it, and re-post it against the correct loan/member.'});
    }
    // A principal or interest repayment posted with no Loan ID at all cannot be attributed to
    // any specific loan's sub-ledger — this breaks loan-wise accounting and is always critical.
    if(!t.reversed && !t.reversalOf && !t.loanId && (t.type==='Loan Repayment'||t.type==='Interest Received')){
      issues.push({sev:'red', text:'Transaction '+t.voucherNo+' is a '+t.type+' with no Loan ID — it cannot be attributed to a specific loan.', fix:'Reverse '+t.voucherNo+' via Journal Voucher → Reverse and re-post the repayment from Members Loan → Collect Repayment, which always attaches the correct Loan ID.'});
    }
    if(!t.reversed && !t.reversalOf && !t.cifId && (t.type==='CIF Repayment'||t.type==='CIF Interest')){
      issues.push({sev:'red', text:'Transaction '+t.voucherNo+' is a '+t.type+' with no CIF ID — it cannot be attributed to a specific CIF tranche.', fix:'Reverse '+t.voucherNo+' via Journal Voucher → Reverse and re-post it from the CIF screen, which always attaches the correct CIF ID.'});
    }
  });
  // repayment posted against a loan that is now closed (the loan may have been closed after this posting)
  DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.loanId && t.credit==='MEMBER_LOANS').forEach(t=>{
    const loan = DB.loans.find(l=>l.id===t.loanId);
    if(loan && loan.status==='Closed' && loanOutstanding(loan.id).principal<-0.5) issues.push({sev:'amber', text:'Loan '+t.loanId+' is closed but shows an overpaid/negative position — check repayment history.', fix:'Open the Loan Ledger for '+t.loanId+' and check whether a repayment was posted after closure, or twice — reverse the extra entry if so.'});
  });
  // possible duplicate transactions: same loan, date, type and amount posted more than once
  const txKeySeen = {};
  DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.loanId && (t.type==='Loan Repayment'||t.type==='Interest Received')).forEach(t=>{
    const key = t.loanId+'|'+t.date+'|'+t.type+'|'+t.amount;
    if(txKeySeen[key]) issues.push({sev:'amber', text:'Possible duplicate: loan '+t.loanId+' has two '+t.type+' entries of '+rupee(t.amount)+' on '+fmtDate(t.date)+'.', fix:'Open the Loan Ledger for '+t.loanId+' and check both entries dated '+fmtDate(t.date)+' — if one is a genuine duplicate, reverse it via Journal Voucher → Reverse.'});
    txKeySeen[key] = true;
  });
  // meetings without any postings
  // unposted / unbalanced transactions can't occur since engine enforces equal dr=cr per entry
  if(!DB.members.length) issues.push({sev:'amber', text:'No members registered yet.', fix:'Open Members → Add Member to register the SHG\'s members.'});
  if(!DB.meetings.length) issues.push({sev:'amber', text:'No meetings have been recorded yet.', fix:'Open Meetings → New Meeting to record the SHG\'s first meeting.'});
  return issues;
}
function dqSummaryRow(issues){
  const red = issues.filter(i=>i.sev==='red').length;
  const amber = issues.filter(i=>i.sev==='amber').length;
  let overall = red>0?'red':(amber>0?'amber':'green');
  let label = overall==='red'?'Error':(overall==='amber'?'Attention Required':'Ready');
  return `<span class="dot ${overall}"></span><b>${label}</b> &nbsp; <span class="hint">${red} error(s), ${amber} item(s) needing attention</span>`;
}
function viewDataQuality(){
  const issues = runDataQuality();
  let html = `<div class="section-title"><h2>Data Quality Check</h2></div>`;
  html += `<div class="card">${dqSummaryRow(issues)}</div>`;
  if(!issues.length){ html += `<div class="card"><div class="empty">No issues found. Records look clean.</div></div>`; return html; }
  html += `<div class="grid cols2">`;
  issues.forEach(i=>{ html += `<div class="qcard"><span class="status" style="color:var(--${i.sev==='red'?'red':(i.sev==='amber'?'amber':'green')})"><span class="dot ${i.sev}"></span>${i.sev==='red'?'Error':'Attention Required'}</span><div style="margin-top:5px">${esc(i.text)}</div>${i.fix?`<div class="hint" style="margin-top:5px"><b>Suggested fix:</b> ${esc(i.fix)}</div>`:''}</div>`; });
  html += `</div>`;
  return html;
}


/* ============================================================ INTEGRITY GUARD
   "No entry is complete if there is a difference."
   After every user action (render), the books are checked. If a NEW entry has created a difference
   (Trial Balance, a member/loan/CIF sub-ledger not agreeing with its control account, an entry that
   cannot be attributed, an over-repaid loan ...) that entry is undone automatically — nothing is
   saved — and a pop-up shows the reason. Differences already present in the data (e.g. after a
   restore/import) are shown in a pop-up with a Fix button; fixes are audit-trailed reversals,
   never deletions. This layer only READS the ledger (via runDataQuality) and restores a snapshot. */
const GUARD = { enabled:true, snap:null, baseIds:null, baseSig:[], pending:null, shown:new Set(), list:[], busy:false };
function guardBlockingIssue(i){
  return i.sev==='red' && /Trial Balance does not match|does not match the sum|references (loan|CIF)|references a member|belongs to a different member|has no (Loan|CIF) ID/.test(i.text) && !/is negative\.?$/.test(i.text);
}
function guardLatestTxn(pred){ for(let k=DB.transactions.length-1;k>=0;k--){ const t=DB.transactions[k]; if(!t.reversed && !t.reversalOf && pred(t)) return t; } return null; }
function integrityFix(issue){
  try{
    let t = null, m;
    if(issue.rev && issue.rev.length){
      return {label: T3('Fix: reverse entry ','ठीक करें: प्रविष्टि रिवर्स करें ','ਠੀਕ ਕਰੋ: ਐਂਟਰੀ ਰਿਵਰਸ ਕਰੋ ')+issue.rev.map(id=>{const x=DB.transactions.find(y=>y.id===id);return x?x.voucherNo:id;}).join(', '), run:()=>issue.rev.forEach(id=>{ reverseTxn(id,'Auto-fix of difference: '+issue.text.slice(0,80)); })};
    }
    if(issue.go) return {label: T3('Fix: open ','ठीक करें: खोलें ','ਠੀਕ ਕਰੋ: ਖੋਲ੍ਹੋ ')+issue.goLabel, run:()=>go(issue.go)};
    if(m = issue.text.match(/^Transaction (\S+) /)) t = DB.transactions.find(x=>x.voucherNo===m[1] && !x.reversed);
    else if(/^Cash balance is negative/.test(issue.text)) t = guardLatestTxn(x=>x.credit==='CASH');
    else if(/^Bank balance is negative/.test(issue.text)) t = guardLatestTxn(x=>x.credit==='BANK');
    else if(/^UPI balance is negative/.test(issue.text)) t = guardLatestTxn(x=>x.credit==='UPI');
    else if(m = issue.text.match(/^Loan (\S+) has been repaid/)) t = guardLatestTxn(x=>x.loanId===m[1] && x.credit==='MEMBER_LOANS');
    else if(/Trial Balance does not match/.test(issue.text)) return {label:T3('Fix: open Trial Balance','ठीक करें: ट्रायल बैलेंस खोलें','ਠੀਕ ਕਰੋ: ਟ੍ਰਾਇਲ ਬੈਲੈਂਸ ਖੋਲ੍ਹੋ'), run:()=>go('trialbalance')};
    if(t) return {label: T3('Fix: reverse entry ','ठीक करें: प्रविष्टि रिवर्स करें ','ਠੀਕ ਕਰੋ: ਐਂਟਰੀ ਰਿਵਰਸ ਕਰੋ ')+t.voucherNo+' ('+rupee(t.amount)+')', run:()=>reverseTxn(t.id,'Auto-fix of difference: '+issue.text.slice(0,80))};
    return {label:T3('Fix: open Data Quality Check','ठीक करें: डेटा गुणवत्ता जाँच खोलें','ਠੀਕ ਕਰੋ: ਡਾਟਾ ਗੁਣਵੱਤਾ ਜਾਂਚ ਖੋਲ੍ਹੋ'), run:()=>go('dataquality')};
  }catch(e){ return null; }
}
function guardShowPopup(items, blocked){
  GUARD.list = items.map(i=>({issue:i, fx: blocked ? {label:T3('Go back and correct the entry','वापस जाकर प्रविष्टि सुधारें','ਵਾਪਸ ਜਾ ਕੇ ਐਂਟਰੀ ਠੀਕ ਕਰੋ'), run:()=>{}} : integrityFix(i)}));
  const head = blocked
    ? `<h3 style="color:#b91c1c;margin-top:0">⛔ ${esc(T3('Entry NOT saved — it would create a difference','प्रविष्टि सेव नहीं हुई — इससे अंतर पैदा होता','ਐਂਟਰੀ ਸੇਵ ਨਹੀਂ ਹੋਈ — ਇਸ ਨਾਲ ਫ਼ਰਕ ਪੈਂਦਾ'))}</h3><div class="msg err">${esc(T3('Nothing was changed in your books. Correct the entry as explained below and try again.','आपकी बहियों में कुछ नहीं बदला। नीचे बताए अनुसार प्रविष्टि सुधारकर फिर कोशिश करें।','ਤੁਹਾਡੀਆਂ ਬਹੀਆਂ ਵਿੱਚ ਕੁਝ ਨਹੀਂ ਬਦਲਿਆ। ਹੇਠਾਂ ਦੱਸੇ ਅਨੁਸਾਰ ਐਂਟਰੀ ਠੀਕ ਕਰਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।'))}</div>`
    : `<h3 style="color:#b91c1c;margin-top:0">⚠ ${esc(T3('A difference was found in your records','आपके रिकॉर्ड में अंतर मिला है','ਤੁਹਾਡੇ ਰਿਕਾਰਡ ਵਿੱਚ ਫ਼ਰਕ ਮਿਲਿਆ ਹੈ'))}</h3>`;
  const rows = GUARD.list.map((x,k)=>`<div style="border:1px solid #fca5a5;background:#fef2f2;border-radius:8px;padding:10px;margin-bottom:8px">
      <div><b>${esc(T3('Reason','कारण','ਕਾਰਨ'))}:</b> ${esc(x.issue.text)}</div>
      ${x.issue.fix?`<div class="hint" style="margin-top:4px">${esc(x.issue.fix)}</div>`:''}
      ${x.fx?`<div style="margin-top:8px"><button class="btn small" onclick="guardRunFix(${k})">🛠 ${esc(x.fx.label)}</button></div>`:''}</div>`).join('');
  openModal(`<div>${head}${rows}<div class="btn-row"><button class="btn secondary" onclick="closeModal()">${esc(T3('Close','बंद करें','ਬੰਦ ਕਰੋ'))}</button></div></div>`, true);
}
function guardRunFix(k){
  const x = GUARD.list[k]; if(!x || !x.fx) return;
  try{
    closeModal();
    x.fx.run();
    saveDB();
    logAudit('INTEGRITY_FIX', x.issue.text.slice(0,120));
    FLASH = {type:'ok', text:T3('Fix applied (audit-trailed). Books re-checked.','सुधार लागू हुआ (ऑडिट में दर्ज)। बहियाँ फिर जाँची गईं।','ਸੁਧਾਰ ਲਾਗੂ ਹੋਇਆ (ਆਡਿਟ ਵਿੱਚ ਦਰਜ)। ਬਹੀਆਂ ਦੁਬਾਰਾ ਜਾਂਚੀਆਂ ਗਈਆਂ।')};
  }catch(e){ FLASH = {type:'error', text:'Could not apply the fix: '+e.message}; }
  render();
}
// Called at the start of render(): undo a just-completed action that created a NEW difference.
function integrityGuard(){
  if(!GUARD.enabled || GUARD.busy || !DB) return;
  GUARD.busy = true;
  try{
    const reds = runDataQuality().filter(guardBlockingIssue);
    if(GUARD.snap && GUARD.baseIds){
      let superset = true; for(const id of GUARD.baseIds){ if(!DB.transactions.some(t=>t.id===id)){ superset=false; break; } }
      if(superset && DB.transactions.length > GUARD.baseIds.size){
        const known = new Set(GUARD.baseSig);
        const fresh = reds.filter(i=>!known.has(i.text));
        if(fresh.length){
          const keepRoute = ROUTE;
          DB = JSON.parse(GUARD.snap);
          saveDB();
          GUARD.pending = {blocked:true, items:fresh};
          FLASH = {type:'error', text:T3('Entry not saved: it would create a difference in the books.','प्रविष्टि सेव नहीं हुई: इससे बहियों में अंतर पैदा होता।','ਐਂਟਰੀ ਸੇਵ ਨਹੀਂ ਹੋਈ: ਇਸ ਨਾਲ ਬਹੀਆਂ ਵਿੱਚ ਫ਼ਰਕ ਪੈਂਦਾ।')};
          ROUTE = keepRoute;
        }
      }
    }
    // (re)baseline from the current — now consistent — state
    GUARD.snap = JSON.stringify(DB);
    GUARD.baseIds = new Set(DB.transactions.map(t=>t.id));
    GUARD.baseSig = runDataQuality().filter(guardBlockingIssue).map(i=>i.text);
  }catch(e){ console.error('integrityGuard', e); }
  GUARD.busy = false;
}
// Called at the end of render(): show the pop-up (never over another open dialog).
function integrityPopupMaybe(){
  try{
    if(!GUARD.enabled || !DB) return;
    const root = document.getElementById('modalRoot');
    if(root && root.innerHTML && root.innerHTML.trim()) return;
    if(GUARD.pending){ const p=GUARD.pending; GUARD.pending=null; guardShowPopup(p.items, p.blocked); return; }
    const reds = runDataQuality().filter(i=>i.sev==='red' && (guardBlockingIssue(i) || /balance is negative/.test(i.text)));
    const fresh = reds.filter(i=>!GUARD.shown.has(i.text));
    if(fresh.length){ fresh.forEach(i=>GUARD.shown.add(i.text)); guardShowPopup(fresh, false); }
  }catch(e){ console.error('integrityPopupMaybe', e); }
}


/* ============================================================ DAILY ENTRIES UPLOAD (Excel / CSV)
   One simple sheet for everyday entries — savings, withdrawals, loans given, repayments, fines, expenses,
   bank deposits ... Each row is posted through the SAME central engine (postTxn) in date order, so Cash Book,
   Bank Book, Ledger, Trial Balance, passbooks, Registers, Grading and Monthly Statements all build themselves.
   Everything is checked first (a full dry run that is rolled back); posting is all-or-nothing. */
const DE_HEADERS = ['Date','EntryType','MemberName','LoanRef','Amount','InterestAmount','Mode','Category','InterestRate','Instalments','Frequency','Purpose','Source','Narration'];
const DE_TYPE_WORDS = {
  Savings:['savings','saving','deposit','member savings','बचत','ਬੱਚਤ'],
  Withdrawal:['withdrawal','savings withdrawal','withdraw','निकासी','ਨਿਕਾਸੀ'],
  LoanGiven:['loan given','loan','new loan','loan disbursed','disbursement','ऋण','ऋण दिया','ਕਰਜ਼ਾ','ਕਰਜ਼ਾ ਦਿੱਤਾ'],
  Repayment:['repayment','loan repayment','repay','instalment','installment','वापसी','ऋण वापसी','ਵਾਪਸੀ','ਕਰਜ਼ਾ ਵਾਪਸੀ'],
  Fine:['fine','penalty','जुर्माना','ਜੁਰਮਾਨਾ'],
  Expense:['expense','expenses','खर्च','ਖਰਚਾ'],
  BankDeposit:['bank deposit','cash to bank','deposit in bank','बैंक जमा','ਬੈਂਕ ਜਮ੍ਹਾਂ'],
  BankWithdrawal:['bank withdrawal','cash from bank','withdraw from bank','बैंक से निकासी','ਬੈਂਕ ਤੋਂ ਨਿਕਾਸੀ'],
  BankInterest:['bank interest','interest from bank','बैंक ब्याज','ਬੈਂਕ ਵਿਆਜ'],
  Donation:['donation','grant','दान','ਦਾਨ'],
  OtherIncome:['other income','income','अन्य आय','ਹੋਰ ਆਮਦਨ'],
  Attendance:['attendance','present','उपस्थिति','ਹਾਜ਼ਰੀ'],
  CIFReceived:['cif received','cif','cif receipt','community investment fund','सीआईएफ प्राप्त','सीआईएफ','ਸੀ.ਆਈ.ਐਫ਼. ਪ੍ਰਾਪਤ','ਸੀ.ਆਈ.ਐਫ਼.'],
  CIFRepayment:['cif repayment','cif repay','cif returned','सीआईएफ वापसी','ਸੀ.ਆਈ.ਐਫ਼. ਵਾਪਸੀ'],
  RFReceived:['rf received','rf','revolving fund','revolving fund received','rf receipt','आरएफ','रिवॉल्विंग फंड','ਆਰ.ਐਫ਼.','ਘੁੰਮਦਾ ਫੰਡ']
};
const DE_ORDER = {Savings:1,Repayment:2,Fine:3,Donation:4,OtherIncome:5,BankInterest:6,BankWithdrawal:7,Attendance:8,CIFReceived:4,RFReceived:4,Withdrawal:10,LoanGiven:11,Expense:12,CIFRepayment:12,BankDeposit:13};
const DE_MEMBER_TYPES = ['Savings','Withdrawal','LoanGiven','Repayment','Fine','Attendance'];
const DE_MEETING_TYPES = ['Savings','Withdrawal','LoanGiven','Repayment','Fine','Expense','Attendance'];
function deNormType(s){ const k=(s||'').trim().toLowerCase().replace(/\s+/g,' '); if(!k) return ''; for(const t in DE_TYPE_WORDS){ if(DE_TYPE_WORDS[t].includes(k)) return t; } return ''; }
function deParseDate(s){
  s=(s||'').trim(); if(!s) return '';
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/); let y,mo,d;
  if(m){ y=+m[1]; mo=+m[2]; d=+m[3]; }
  else if((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/))){ d=+m[1]; mo=+m[2]; y=+m[3]; if(y<100) y+=2000; }
  else if((m = s.match(/^(\d{1,2})[-\/ ]([A-Za-z]{3})[A-Za-z]*[-\/ ,]+(\d{2,4})$/))){ const mn=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].toLowerCase()); if(mn<0) return ''; d=+m[1]; mo=mn+1; y=+m[3]; if(y<100) y+=2000; }
  else return '';
  if(mo<1||mo>12||d<1||d>31) return '';
  const iso = y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  const dt = new Date(iso+'T00:00:00'); if(isNaN(dt.getTime()) || dt.getDate()!==d) return '';
  return iso;
}
function deParseAmt(s){ s=String(s==null?'':s).replace(/[₹,\s]|rs\.?/gi,''); if(s==='') return null; const n=Number(s); return isFinite(n)?Math.round(n*100)/100:NaN; }
function deMode(s){ const k=(s||'').trim().toLowerCase(); if(!k||/^(cash|नकद|ਨਕਦ)$/.test(k)) return 'CASH'; if(/bank|upi|online|gpay|phonepe|paytm|neft|imps|बैंक|ਬੈਂਕ/.test(k)) return 'BANK'; return null; }
function deFindMember(o){
  const id=(o.MemberID||'').trim();
  if(id){ const m=DB.members.find(x=>x.id===id); return m?{m}:{err:'Member ID "'+id+'" not found.'}; }
  const nm=(o.MemberName||'').trim().toLowerCase().replace(/\s+/g,' ');
  if(!nm) return {err:'MemberName is needed for this entry type.'};
  const hit=DB.members.filter(x=>(x.name||'').trim().toLowerCase().replace(/\s+/g,' ')===nm);
  if(hit.length===1) return {m:hit[0]};
  if(hit.length>1) return {err:'Two members are named "'+o.MemberName+'" — add a MemberID column to tell them apart.'};
  return {err:'Member "'+o.MemberName+'" not found — spell it exactly as in the Members list.'};
}
function deHash(s){ let h=5381; for(let i=0;i<s.length;i++){ h=((h<<5)+h+s.charCodeAt(i))|0; } return String(h>>>0)+':'+s.length; }
function deRun(rows, opts, commit){
  const snap = JSON.stringify(DB);
  const res = {errors:[], warnings:[], byType:{}, byDate:{}, posted:0, meetings:0, rowsRead:0, newLoans:0, totals:{in:0,out:0}};
  const err=(row,msg)=>res.errors.push({row,msg}), warn=(row,msg)=>res.warnings.push({row,msg});
  try{
    const today = todayStr();
    const ents = [];
    rows.forEach((o,i)=>{
      const row = i+2;
      if(!Object.values(o).some(v=>String(v||'').trim()!=='')) return;
      if(/^#/.test((o.Date||'').trim())) return;
      res.rowsRead++;
      const e = {row, o, errors:[]};
      e.date = deParseDate(o.Date); if(!e.date) e.errors.push('Date "'+(o.Date||'')+'" is not valid — write it like 05-10-2026 (day-month-year).'); else if(e.date>today) e.errors.push('Date is in the future.');
      e.type = deNormType(o.EntryType); if(!e.type) e.errors.push('EntryType "'+(o.EntryType||'')+'" is not recognised — see the EntryTypes sheet.');
      e.amount = deParseAmt(o.Amount); e.interest = deParseAmt(o.InterestAmount);
      if(Number.isNaN(e.amount)) e.errors.push('Amount is not a number.'); if(Number.isNaN(e.interest)) e.errors.push('InterestAmount is not a number.');
      e.mode = deMode(o.Mode); if(e.mode===null) e.errors.push('Mode "'+o.Mode+'" is not recognised — write Cash or Bank.');
      if(e.type && e.type!=='Attendance'){
        const a = e.amount||0, ia = e.interest||0;
        if(e.type==='Repayment'||e.type==='CIFRepayment'){ if(a<0||ia<0) e.errors.push('Amounts cannot be negative.'); else if(a<=0 && ia<=0) e.errors.push('Enter the principal in Amount and/or the interest in InterestAmount.'); }
        else if(!(a>0)) e.errors.push('Amount must be more than zero.');
      }
      if(e.type && DE_MEMBER_TYPES.includes(e.type)){ const f=deFindMember(o); if(f.err) e.errors.push(f.err); else e.member=f.m; }
      if(e.member && e.type!=='Repayment' && e.member.status!=='Active') e.errors.push(e.member.name+' is not an Active member.');
      if((e.type==='CIFReceived'||e.type==='RFReceived') && !(o.Source||'').trim()) e.errors.push('Source is needed — who gave the money (for example the VO / CLF name).');
      e.order = DE_ORDER[e.type]||99;
      if(e.errors.length) e.errors.forEach(m=>err(row,m));
      ents.push(e);
    });
    // possible duplicates (warnings only)
    const seen = {};
    ents.filter(e=>!e.errors.length).forEach(e=>{
      const k=[e.date,e.type,e.member?e.member.id:'',e.amount,e.interest||0,(e.o.LoanRef||'')].join('|');
      if(seen[k]) warn(e.row,'Looks identical to row '+seen[k]+' (same date, type, member and amount).'); else seen[k]=e.row;
      if(e.member && ['Savings','Withdrawal','Fine'].includes(e.type)){
        const tt = {Savings:'Savings',Withdrawal:'Savings Withdrawal',Fine:'Fine'}[e.type];
        if(DB.transactions.some(t=>!t.reversed&&!t.reversalOf&&t.date===e.date&&t.type===tt&&t.memberId===e.member.id&&Math.abs(t.amount-e.amount)<0.005)) warn(e.row,'The app already has the same '+tt+' for '+e.member.name+' on this date.');
      }
    });
    // post date by date (cash in before cash out within a day)
    const good = ents.filter(e=>!e.errors.length).sort((a,b)=> a.date<b.date?-1:a.date>b.date?1:(a.order-b.order||a.row-b.row));
    const refMap = {};
    const dates = [...new Set(good.map(e=>e.date))];
    dates.forEach(date=>{
      const day = good.filter(e=>e.date===date);
      const meetingRows = day.filter(e=>DE_MEETING_TYPES.includes(e.type));
      const existingMeeting = DB.meetings.some(m=>m.date===date);
      let meetingId = '';
      if(opts.makeMeetings && meetingRows.length){ if(existingMeeting) warn(meetingRows[0].row,'A meeting is already recorded on '+fmtDate(date)+' — entries are posted but no second meeting record is made.'); else meetingId = nextId('MTG'); }
      const tot = {savings:0,principal:0,interest:0,newLoans:0,expenses:0,fines:0,withdrawals:0};
      const presentSet = new Set(); const attendanceExplicit = day.some(e=>e.type==='Attendance');
      const touchedLoans = new Set();
      day.forEach(e=>{
        const rowSnap = {txn:DB.transactions.length, aud:DB.auditLog.length, loans:DB.loans.length, seq:DB.seq, cats:DB.expenseCategories.length, cif:DB.cif.length, rf:DB.revolvingFund.length};
        try{
          const mid = DE_MEETING_TYPES.includes(e.type) ? meetingId : '';
          const nm = (e.o.Narration||'').trim(); const tag = nm ? (' — '+nm) : '';
          const m = e.member; const amt = e.amount||0;
          const bump = (k,v)=>{ res.byType[k]=res.byType[k]||{n:0,amt:0}; res.byType[k].n++; res.byType[k].amt+=v; };
          const d = res.byDate[date] = res.byDate[date]||{n:0,inn:0,out:0};
          const modeLbl = e.mode==='BANK'?' (Bank)':'';
          switch(e.type){
            case 'Savings': postTxn({date,type:'Savings',debit:e.mode,credit:'MEMBER_SAVINGS',amount:amt,memberId:m.id,meetingId:mid,narration:'Savings — '+m.name+modeLbl+tag}); tot.savings+=amt; d.inn+=amt; bump('Savings',amt); presentSet.add(m.id); break;
            case 'Withdrawal': {
              const bal = memberSavingsBalance(m.id, date);
              if(amt>bal+0.005) throw new Error(m.name+'\'s withdrawal '+rupee(amt)+' is more than her savings balance on that date ('+rupee(bal)+').');
              postTxn({date,type:'Savings Withdrawal',debit:'MEMBER_SAVINGS',credit:e.mode,amount:amt,memberId:m.id,meetingId:mid,narration:'Savings withdrawal — '+m.name+modeLbl+tag}); tot.withdrawals+=amt; d.out+=amt; bump('Withdrawal',amt); presentSet.add(m.id); break; }
            case 'LoanGiven': {
              const rate = deParseAmt(e.o.InterestRate), inst = parseInt(e.o.Instalments,10);
              if(rate===null||Number.isNaN(rate)||rate<0) throw new Error('InterestRate is needed for a loan (write 0 if there is no interest).');
              if(!(inst>=1&&inst<=120)) throw new Error('Instalments must be a number from 1 to 120.');
              let freq = (e.o.Frequency||'Monthly').trim(); freq = ['Weekly','Fortnightly','Monthly'].find(f=>f.toLowerCase()===freq.toLowerCase())||''; if(!freq) throw new Error('Frequency must be Weekly, Fortnightly or Monthly.');
              const ref=(e.o.LoanRef||'').trim();
              if(ref && (DB.loans.some(l=>l.sheetRef===ref)||refMap[ref])) throw new Error('LoanRef "'+ref+'" is already used for another loan.');
              const loan = {id:nextId('LOAN'), memberId:m.id, purpose:(e.o.Purpose||'').trim()||'Not stated', sanctionDate:date, disbursementDate:date, mode:e.mode, principal:amt, interestRate:rate, instalments:inst, frequency:freq, interestMethod:'reducing', status:'Active', nextDueDate:addPeriod(date,1,freq), sheetRef:ref};
              postTxn({date,type:'Disbursement',debit:'MEMBER_LOANS',credit:e.mode,amount:amt,memberId:m.id,loanId:loan.id,meetingId:mid,narration:'Loan disbursed — '+m.name+modeLbl+tag});
              DB.loans.push(loan); if(ref) refMap[ref]=loan.id; logAudit('LOAN_SANCTION', loan.id+' sanctioned & disbursed for '+m.name+' — '+rupee(amt)+' (Daily Entries upload)');
              tot.newLoans+=amt; d.out+=amt; res.newLoans++; bump('Loan Given',amt); presentSet.add(m.id); break; }
            case 'Repayment': {
              const ref=(e.o.LoanRef||'').trim(); let loan=null;
              if(ref){ loan = DB.loans.find(l=>l.id===(refMap[ref]||'')) || DB.loans.find(l=>l.sheetRef===ref || l.id===ref); if(!loan) throw new Error('LoanRef "'+ref+'" not found — it must match a Loan Given row (this or an earlier upload).'); }
              else { const act = DB.loans.filter(l=>l.memberId===m.id && l.status!=='Closed' && l.disbursementDate<=date); if(act.length===1) loan=act[0]; else throw new Error(act.length? (m.name+' has '+act.length+' active loans — write the LoanRef.') : (m.name+' has no active loan on this date.')); }
              if(loan.memberId!==m.id) throw new Error('Loan '+(ref||loan.id)+' belongs to '+memberName(loan.memberId)+', not '+m.name+'.');
              if(date<loan.disbursementDate) throw new Error('Repayment is dated before the loan was given ('+fmtDate(loan.disbursementDate)+').');
              const out = loanOutstandingAsOf(loan.id, date);
              if(amt>out+0.005) throw new Error('Principal '+rupee(amt)+' is more than the loan balance on that date ('+rupee(out)+').');
              const ia = e.interest||0;
              if(amt>0) postTxn({date,type:'Loan Repayment',debit:e.mode,credit:'MEMBER_LOANS',amount:amt,memberId:m.id,loanId:loan.id,meetingId:mid,narration:'Principal repayment — '+m.name+' ('+loan.id+')'+modeLbl+tag});
              if(ia>0) postTxn({date,type:'Interest Received',debit:e.mode,credit:'INTEREST_INCOME',amount:ia,memberId:m.id,loanId:loan.id,meetingId:mid,narration:'Interest received — '+m.name+' ('+loan.id+')'+modeLbl+tag});
              tot.principal+=amt; tot.interest+=ia; d.inn+=amt+ia; touchedLoans.add(loan.id); bump('Repayment',amt+ia); presentSet.add(m.id); break; }
            case 'CIFReceived': {
              const rate = deParseAmt(e.o.InterestRate); if(rate===null||Number.isNaN(rate)||rate<0) throw new Error('InterestRate is needed for CIF (write 0 if there is none).');
              let per = parseInt(e.o.Instalments,10); if(!(per>=1)) per = 36;
              let freq = (e.o.Frequency||'Monthly').trim(); freq = ['Weekly','Fortnightly','Monthly'].find(f=>f.toLowerCase()===freq.toLowerCase())||''; if(!freq) throw new Error('Frequency must be Weekly, Fortnightly or Monthly.');
              const ref=(e.o.LoanRef||'').trim(); if(ref && (DB.cif.some(x=>x.sheetRef===ref)||refMap['CIF:'+ref])) throw new Error('Ref "'+ref+'" is already used for another CIF.');
              const c = {id:nextId('CIF'), date, source:(e.o.Source||'').trim(), amount:amt, rate, period:per, interestMethod:'reducing', frequency:freq, bank:e.mode, status:'Active', sheetRef:ref};
              postTxn({date,type:'CIF Receipt',debit:e.mode,credit:'CIF',amount:amt,cifId:c.id,narration:'CIF received from '+c.source+' ('+c.id+')'+tag});
              DB.cif.push(c); if(ref) refMap['CIF:'+ref]=c.id; logAudit('CIF_RECEIVED', c.id+' received from '+c.source+' — '+rupee(amt)+' (Daily Entries upload)');
              d.inn+=amt; res.newCIF=(res.newCIF||0)+1; bump('CIF Received',amt); break; }
            case 'CIFRepayment': {
              const ref=(e.o.LoanRef||'').trim(); let c=null;
              if(ref){ c = DB.cif.find(x=>x.id===(refMap['CIF:'+ref]||'')) || DB.cif.find(x=>x.sheetRef===ref || x.id===ref); if(!c) throw new Error('Ref "'+ref+'" not found — it must match a CIF Received row (this or an earlier upload) or the CIF ID.'); }
              else { const act = DB.cif.filter(x=>x.status!=='Closed' && x.date<=date); if(act.length===1) c=act[0]; else throw new Error(act.length ? ('There are '+act.length+' active CIF tranches — write the Ref (or CIF ID) in the LoanRef column.') : 'There is no active CIF on this date.'); }
              if(date<c.date) throw new Error('Repayment is dated before the CIF was received ('+fmtDate(c.date)+').');
              const pr = amt, ia = e.interest||0; const out = Math.max(0, accountBalance('CIF',{cifId:c.id, upToDate:date}));
              if(pr>out+0.5) throw new Error('Principal '+rupee(pr)+' is more than the CIF balance on that date ('+rupee(out)+').');
              if(pr>0) postTxn({date,type:'CIF Repayment',debit:'CIF',credit:e.mode,amount:pr,cifId:c.id,narration:'Principal repaid — '+c.id+tag});
              if(ia>0) postTxn({date,type:'CIF Interest',debit:'INTEREST_EXPENSE',credit:e.mode,amount:ia,cifId:c.id,narration:'Interest paid — '+c.id+tag});
              if(cifTrancheOutstanding(c.id)<=0.5) c.status='Closed';
              d.out+=pr+ia; bump('CIF Repayment',pr+ia); break; }
            case 'RFReceived': {
              const rate = deParseAmt(e.o.InterestRate)||0; const src=(e.o.Source||'').trim();
              postTxn({date,type:'Revolving Fund Receipt',debit:e.mode,credit:'REVOLVING_FUND',amount:amt,narration:'Revolving Fund received from '+src+tag});
              DB.revolvingFund.push({date, source:src, amount:amt, rate, period:60, bank:e.mode}); d.inn+=amt; bump('RF Received',amt); break; }
            case 'Fine': postTxn({date,type:'Fine',debit:e.mode,credit:'FINE_INCOME',amount:amt,memberId:m.id,meetingId:mid,narration:'Fine/penalty — '+m.name+modeLbl+tag}); tot.fines+=amt; d.inn+=amt; bump('Fine',amt); presentSet.add(m.id); break;
            case 'Attendance': presentSet.add(m.id); bump('Attendance',0); break;
            case 'Expense': {
              let cat=(e.o.Category||'').trim(); if(!cat) throw new Error('Category is needed for an expense (for example Stationery, Refreshments, Travel).');
              const found = DB.expenseCategories.find(c=>c.toLowerCase()===cat.toLowerCase()); if(found) cat=found; else { DB.expenseCategories.push(cat); warn(e.row,'New expense category "'+cat+'" was added.'); }
              postTxn({date,type:'Expense',debit:'EXP_'+cat,credit:e.mode,amount:amt,meetingId:mid,narration:'Expense — '+cat+modeLbl+tag}); tot.expenses+=amt; d.out+=amt; bump('Expense',amt); break; }
            case 'BankDeposit': postTxn({date,type:'Bank Deposit',debit:'BANK',credit:'CASH',amount:amt,narration:'Cash deposited in bank'+tag}); bump('Bank Deposit',amt); break;
            case 'BankWithdrawal': postTxn({date,type:'Bank Withdrawal',debit:'CASH',credit:'BANK',amount:amt,narration:'Cash withdrawn from bank'+tag}); bump('Bank Withdrawal',amt); break;
            case 'BankInterest': postTxn({date,type:'Bank Interest',debit:'BANK',credit:'BANK_INTEREST',amount:amt,narration:'Interest credited by bank'+tag}); d.inn+=amt; bump('Bank Interest',amt); break;
            case 'Donation': postTxn({date,type:'Donation',debit:e.mode,credit:'DONATION_INCOME',amount:amt,narration:'Donation received'+modeLbl+tag}); d.inn+=amt; bump('Donation',amt); break;
            case 'OtherIncome': postTxn({date,type:'Other Income',debit:e.mode,credit:'OTHER_INCOME',amount:amt,narration:'Other income'+modeLbl+tag}); d.inn+=amt; bump('Other Income',amt); break;
          }
          d.n++; res.posted += (e.type==='Attendance'?0:1);
        }catch(ex){
          DB.transactions.length=rowSnap.txn; DB.seq=rowSnap.seq; DB.expenseCategories.length=rowSnap.cats;
          while(DB.loans.length>rowSnap.loans) DB.loans.pop(); while(DB.cif.length>rowSnap.cif) DB.cif.pop(); while(DB.revolvingFund.length>rowSnap.rf) DB.revolvingFund.pop();
          err(e.row, ex.message);
        }
      });
      touchedLoans.forEach(id=>{ const loan=DB.loans.find(l=>l.id===id); if(!loan) return; if(loanEligibleForClosure(loan)){ loan.status='Closed'; loan.nextDueDate=''; logAudit('CLOSE_LOAN', loan.id+' marked closed (fully repaid) — Daily Entries upload'); } else { const nxt=generateLoanSchedule(loan.id, date).find(s=>s.status!=='Paid'); loan.nextDueDate = nxt?nxt.dueDate:''; } });
      if(meetingId){
        const act = activeMembers();
        const ids = attendanceExplicit ? [...presentSet] : [...presentSet];
        const names = ids.map(memberName).join(', ') || '—';
        const absent = act.filter(m=>!ids.includes(m.id));
        DB.meetings.push({id:meetingId, date, place:'Uploaded from Excel', totalMembers:act.length, present:ids.length, presentIds:ids, absentIds:absent.map(m=>m.id),
          totals:tot, actualReceived: tot.savings+tot.principal+tot.interest+tot.fines, mode:'Cash', closingCash:accountBalance('CASH',{upToDate:date}),
          minutes:[{topic:'Attendance',discussion:'Entered through the Daily Entries sheet. Present ('+ids.length+'): '+names+'. '+(attendanceExplicit?'Attendance rows were supplied in the sheet.':'Members who had an entry that day are shown as present — correct this if needed.')}],
          enterprise:null, nextMeetingDate:'', bankDeposit:null, postedBy:DB.settings.currentUserName, postedAt:nowStamp(), imported:true});
        res.meetings++;
      }
    });
    Object.values(res.byDate).forEach(d=>{ res.totals.in+=d.inn; res.totals.out+=d.out; });
    const tb = generateTrialBalance(); res.tbDiff = tb.diff;
    if(commit && !res.errors.length){
      logAudit('DAILY_ENTRIES_UPLOAD', res.posted+' entry(ies) posted from the Daily Entries sheet ('+dates.length+' date(s), '+res.meetings+' meeting record(s))');
      res.committed = true;
    }
  }catch(ex){ res.errors.push({row:0,msg:'Unexpected problem: '+ex.message}); }
  if(!res.committed){ DB = JSON.parse(snap); }   // dry run, or any error: nothing is kept
  return res;
}
function deUI(){ if(!window.__deUI) window.__deUI = {rows:null, text:'', fileName:'', res:null, makeMeetings:true, allowDup:false, done:null}; return window.__deUI; }
function deTemplateSheets(){
  const S=[['2026-10-05','Savings','Sunita Devi','','200','','Cash','','','','','','Monthly savings'],
   ['2026-10-05','Savings','Meena Kumari','','200','','Cash','','','','','',''],
   ['2026-10-05','Fine','Meena Kumari','','20','','Cash','','','','','','Late coming'],
   ['2026-10-05','Loan Given','Sunita Devi','L1','10000','','Cash','','12','10','Monthly','Dairy',''],
   ['2026-10-05','Expense','','','150','','Cash','Stationery','','','','','Register and pens'],
   ['2026-10-05','Bank Deposit','','','3000','','Bank','','','','','','Cash taken to bank'],
   ['2026-11-05','Savings','Sunita Devi','','200','','Cash','','','','','',''],
   ['2026-11-05','Repayment','Sunita Devi','L1','1000','100','Cash','','','','','','First instalment'],
   ['2026-11-05','Withdrawal','Meena Kumari','','100','','Cash','','','','','','Emergency'],
   ['2026-11-30','Bank Interest','','','45','','Bank','','','','','','Interest in passbook']];
  S.forEach(r=>r.splice(12,0,''));
  S.push(['2026-10-10','CIF Received','','C1','50000','','Bank','','12','24','Monthly','','Rampur VO','CIF from VO'],['2026-10-12','RF Received','','','30000','','Bank','','0','','','','Rampur CLF','Revolving Fund'],['2026-11-10','CIF Repayment','','C1','2000','500','Bank','','','','','','','First CIF instalment']);
  const types=[['Savings','Money a member saves','Date, MemberName, Amount, Mode'],
   ['Withdrawal','Member takes out her savings','Date, MemberName, Amount, Mode'],
   ['Loan Given','New loan to a member','Date, MemberName, Amount, InterestRate (yearly %), Instalments, Frequency, Purpose, LoanRef (your own short name, e.g. L1), Mode'],
   ['Repayment','Member pays back a loan','Date, MemberName, Amount (principal), InterestAmount, LoanRef (needed only if she has more than one loan), Mode'],
   ['Fine','Fine / penalty from a member','Date, MemberName, Amount, Mode'],
   ['Expense','Money spent by the group','Date, Amount, Category (e.g. Stationery), Mode, Narration'],
   ['Bank Deposit','Cash taken to the bank','Date, Amount'],['Bank Withdrawal','Cash taken out of the bank','Date, Amount'],
   ['Bank Interest','Interest the bank added','Date, Amount'],['Donation','Donation / grant received','Date, Amount, Mode'],
   ['Other Income','Any other income','Date, Amount, Mode'],['Attendance','Member was present (optional)','Date, MemberName'],
   ['CIF Received','CIF money received from VO/CLF','Date, Amount, Mode, Source (who gave it), InterestRate, Instalments, Frequency, LoanRef (your own short name for this CIF, e.g. C1)'],
   ['CIF Repayment','Paying back a CIF','Date, Amount (principal), InterestAmount, Mode, LoanRef (the CIF name; needed only if more than one CIF is running)'],
   ['RF Received','Revolving Fund received','Date, Amount, Mode, Source (who gave it), InterestRate (usually 0)']];
  const steps=[['1','Fill one row for every entry. Dates like 05-10-2026 (day-month-year) are fine. Rows can be in any order — the app posts them date by date.'],
   ['2','MemberName must be spelled exactly as in the Members list. Add the members first (Members screen or Bulk Data Import).'],
   ['3','Mode is Cash or Bank (UPI counts as Bank). Leave it blank for Cash.'],
   ['4','Save As CSV (Comma delimited) from Excel, then open Daily Entries Upload in the app and choose the file.'],
   ['5','The app first CHECKS everything and shows each problem with its row number. Nothing is saved until every row is correct and you press Post.'],
   ['6','After posting, Cash Book, Bank Book, Ledger, Trial Balance, member passbooks, Registers, Grading and Monthly Statements are all ready — nothing else to enter.'],
   ['Hindi','हर प्रविष्टि के लिए एक पंक्ति भरें; तारीख 05-10-2026 (दिन-माह-वर्ष) लिखें; सदस्य का नाम सूची जैसा ही लिखें; एक्सेल से CSV में सेव करें और ऐप में "Daily Entries Upload" से फ़ाइल चुनें। ऐप पहले सब जाँचता है, सब सही होने पर ही पोस्ट होता है।'],
   ['Punjabi','ਹਰ ਐਂਟਰੀ ਲਈ ਇੱਕ ਕਤਾਰ ਭਰੋ; ਮਿਤੀ 05-10-2026 (ਦਿਨ-ਮਹੀਨਾ-ਸਾਲ) ਲਿਖੋ; ਮੈਂਬਰ ਦਾ ਨਾਮ ਸੂਚੀ ਵਾਂਗ ਹੀ ਲਿਖੋ; ਐਕਸਲ ਤੋਂ CSV ਵਿੱਚ ਸੇਵ ਕਰੋ ਅਤੇ ਐਪ ਵਿੱਚ "Daily Entries Upload" ਤੋਂ ਫ਼ਾਈਲ ਚੁਣੋ। ਐਪ ਪਹਿਲਾਂ ਸਭ ਜਾਂਚਦੀ ਹੈ, ਸਭ ਸਹੀ ਹੋਣ ਤੇ ਹੀ ਪੋਸਟ ਹੁੰਦਾ ਹੈ।']];
  return [{name:'Instructions',headers:['Step','What to do'],rows:steps},{name:'Daily_Entries',headers:DE_HEADERS,rows:S},{name:'EntryTypes',headers:['EntryType','Meaning','Columns to fill'],rows:types}];
}
function downloadDailyEntriesTemplateExcel(){ downloadFile('SHG_Daily_Entries_Template.xls', importTemplatesToSpreadsheetXML(deTemplateSheets()), 'application/vnd.ms-excel'); }
function downloadDailyEntriesTemplateCSV(){ const s=deTemplateSheets()[1]; downloadFile('SHG_Daily_Entries_Template.csv', '﻿'+toCSV(s.headers, s.rows), 'text/csv'); }
function deFile(){
  const inp=document.getElementById('deFile'); const u=deUI();
  if(!inp||!inp.files.length){ flash('error','Choose a CSV file first.'); render(); return; }
  const rd=new FileReader();
  rd.onload=e=>{
    let text=String(e.target.result||'').replace(/^﻿/,'');
    if(/^<\?xml|^<Workbook/i.test(text.trim())){ u.res={errors:[{row:0,msg:'This is an Excel .xls file. Please open it in Excel and use File → Save As → CSV (Comma delimited), then choose that CSV file.'}],warnings:[],byType:{},byDate:{},posted:0}; u.rows=null; render(); return; }
    // some Indian-locale Excel versions save with ';' — convert when there is no comma in the header line
    const first=text.split(/\r?\n/)[0]||''; if(first.indexOf(',')<0 && first.indexOf(';')>=0) text=text.split(/\r?\n/).map(l=>l.replace(/;/g,',')).join('\n');
    u.text=text; u.fileName=inp.files[0].name; u.done=null; u.allowDup=false;
    const rows=csvRowsToObjects(parseCSV(text));
    const missing=['Date','EntryType'].filter(h=>!(rows.length? (h in rows[0]) : false));
    if(!rows.length||missing.length){ u.rows=null; u.res={errors:[{row:0,msg: !rows.length?'The file has no entries.':'The first row must contain the column names (Date, EntryType, MemberName, ...). Missing: '+missing.join(', ')+'. Use the template.'}],warnings:[],byType:{},byDate:{},posted:0}; render(); return; }
    u.rows=rows; u.hash=deHash(text.trim());
    u.dupFile = (DB.settings.dailyUploadHashes||[]).includes(u.hash);
    u.res=deRun(rows,{makeMeetings:u.makeMeetings},false); render();
  };
  rd.readAsText(inp.files[0]);
}
function deToggleMeetings(v){ const u=deUI(); u.makeMeetings=!!v; if(u.rows) u.res=deRun(u.rows,{makeMeetings:u.makeMeetings},false); render(); }
function dePost(){
  const u=deUI(); if(!u.rows||!u.res||u.res.errors.length) return;
  if(u.dupFile && !u.allowDup){ flash('error','This same file was already posted before. Tick the box to confirm you really want to post it again.'); render(); return; }
  const r=deRun(u.rows,{makeMeetings:u.makeMeetings},true);
  if(!r.committed){ u.res=r; flash('error','Nothing was posted — please fix the problems listed.'); render(); return; }
  DB.settings.dailyUploadHashes = (DB.settings.dailyUploadHashes||[]).concat([u.hash]).slice(-50);
  saveDB();
  u.done = r; u.rows=null; u.res=null; u.text='';
  flash('ok', r.posted+' entries posted date-wise. Books and statements are ready.'); render();
}
function viewDailyEntries(){
  const u=deUI(); const r=u.res;
  let html=`<div class="section-title"><h2>Daily Entries Upload (Excel / CSV)</h2></div>`;
  html+=`<div class="msg info">Fill ONE simple sheet with every entry — savings, repayments, loans given, fines, expenses, bank deposits — and upload it. The app checks every row first, then posts them <b>date by date</b> through the normal accounting engine. Cash Book, Bank Book, Ledger, Trial Balance, member passbooks, Registers, Grading and Monthly Statements then build themselves.</div>`;
  html+=`<div class="card"><h3>Step 1 — Download the sheet</h3><div class="row"><button class="btn" onclick="downloadDailyEntriesTemplateExcel()">Download Excel sheet (with instructions)</button><button class="btn secondary" onclick="downloadDailyEntriesTemplateCSV()">Download CSV only</button></div>
    <p class="hint">The Excel sheet has 3 tabs: Instructions, Daily_Entries (with example rows to replace) and EntryTypes. Members must already be in the app (Members screen or Bulk Data Import). For CIF and Revolving Fund rows, fill the Source column (who gave the money) and use LoanRef as your own short name for each CIF (for example C1) so its repayments can be linked.</p></div>`;
  html+=`<div class="card"><h3>Step 2 — Upload your filled sheet</h3><p class="hint">In Excel use File → Save As → CSV (Comma delimited). Then choose that file here.</p>
    <div class="row"><input type="file" id="deFile" accept=".csv,text/csv"><button class="btn" onclick="deFile()">Check my file</button></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-weight:normal"><input type="checkbox" ${u.makeMeetings?'checked':''} onchange="deToggleMeetings(this.checked)"> Also create a meeting record for each date that has savings / repayments (needed for Minutes, Attendance and Grading)</label></div>`;
  if(u.done){
    const d=u.done;
    html+=`<div class="card" style="border-left:4px solid var(--green,#15803d)"><h3>✅ Posted</h3><p><b>${d.posted}</b> entries on <b>${Object.keys(d.byDate).length}</b> date(s); ${d.meetings} meeting record(s) created${d.newLoans?('; '+d.newLoans+' new loan(s)'):''}. Trial Balance difference: ${rupee(Math.abs(d.tbDiff||0))}.</p>
      <div class="row"><button class="btn" onclick="go('cashbook')">Cash Book</button><button class="btn secondary" onclick="go('bankbook')">Bank Book</button><button class="btn secondary" onclick="go('trialbalance')">Trial Balance</button><button class="btn secondary" onclick="go('monthlystatements')">Monthly Statements</button><button class="btn secondary" onclick="go('registers')">Registers</button></div></div>`;
  }
  if(r){
    const bad=r.errors.length;
    html+=`<div class="card"><h3>Step 3 — Check result</h3>`;
    if(u.fileName) html+=`<p class="hint">File: ${esc(u.fileName)} · ${r.rowsRead||0} row(s) read</p>`;
    if(bad){ html+=`<div class="msg err"><b>${bad} problem(s) found. Nothing has been saved.</b> Correct these rows in Excel, save again and re-upload.</div>
      ${tbl(['Row','Problem'], r.errors.slice(0,200).map(e=>[e.row||'—',esc(e.msg)]))}`; }
    else {
      html+=`<div class="msg ok"><b>All ${r.rowsRead} rows are correct.</b> Ready to post (the check was only a trial — nothing has been saved yet).</div>`;
      html+=tbl(['Type','Entries','Amount'], Object.keys(r.byType).map(k=>[esc(k), r.byType[k].n, rightCell(rupee(r.byType[k].amt))]));
      const ds=Object.keys(r.byDate).sort();
      html+=`<details style="margin-top:8px"><summary>Date-wise summary (${ds.length} dates)</summary>${tbl(['Date','Entries','Money in','Money out'], ds.map(k=>[fmtDate(k),r.byDate[k].n,rightCell(rupee(r.byDate[k].inn)),rightCell(rupee(r.byDate[k].out))]))}</details>`;
      if(u.dupFile) html+=`<div class="msg err" style="margin-top:8px">⚠ This exact file was posted before. <label style="font-weight:normal"><input type="checkbox" ${u.allowDup?'checked':''} onchange="deUI().allowDup=this.checked"> I really want to post it again</label></div>`;
      html+=`<div class="row" style="margin-top:10px"><button class="btn" style="background:#15803d;font-size:16px" onclick="dePost()">Post ${r.posted} entries now</button></div>`;
    }
    if(r.warnings.length) html+=`<div class="msg info" style="margin-top:8px"><b>Please look at these (not errors):</b>${tbl(['Row','Note'], r.warnings.slice(0,100).map(e=>[e.row,esc(e.msg)]))}</div>`;
    html+=`</div>`;
  }
  return html;
}

/* ============================================================ HEALTH CHECK */
function daysSince(iso){ if(!iso) return null; const d=(Date.now()-new Date(iso).getTime())/86400000; return Math.floor(d); }
function storageUsageKB(){ try{ return Math.round((JSON.stringify(DB).length)/1024); }catch(e){ return 0; } }
function viewHealthCheck(){
  let html = `<div class="section-title"><h2>Health Check</h2><span class="hint">A quick, all-in-one status check of your data, backups and this device</span></div>`;

  // --- overall status
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length, dqAmber = dq.filter(i=>i.sev==='amber').length;
  const backupDays = daysSince(DB.settings.lastBackupAt);
  const backupStale = backupDays===null || backupDays>7;
  const storageKB = storageUsageKB();
  const storageWarn = storageKB > 4000; // browser localStorage is typically ~5-10MB
  let overall = 'green', overallLabel = 'Healthy';
  if(dqRed>0 || storageWarn){ overall='red'; overallLabel='Needs Attention'; }
  else if(dqAmber>0 || backupStale){ overall='amber'; overallLabel='Attention Recommended'; }
  html += `<div class="card"><span class="dot ${overall}"></span><b>${overallLabel}</b></div>`;

  html += `<div class="grid cols3">
    ${stat('Data Quality Errors', dqRed, dqRed>0)}
    ${stat('Data Quality Warnings', dqAmber, dqAmber>0)}
    ${stat('Storage Used', storageKB+' KB', storageWarn)}
    ${stat('Last Backup', DB.settings.lastBackupAt ? (backupDays+' day(s) ago') : 'Never', backupStale)}
    ${stat('Active Members', activeMembers().length)}
    ${stat('Demo Data', DB.settings.demoDataLoaded ? 'Loaded' : 'Not loaded', DB.settings.demoDataLoaded)}
  </div>`;

  html += `<div class="card"><h3>Backup Status</h3>`;
  if(!DB.settings.lastBackupAt){
    html += `<div class="msg err">No backup has ever been taken on this device. If the browser data is cleared, all records will be lost. Take a backup now.</div>`;
  } else if(backupStale){
    html += `<div class="msg amber" style="background:var(--amber-bg);color:var(--amber)">Last backup was ${backupDays} day(s) ago (${fmtDate(DB.settings.lastBackupAt.slice(0,10))}). A fresh backup is recommended after every few meetings.</div>`;
  } else {
    html += `<div class="msg ok">Last backup was ${backupDays} day(s) ago (${fmtDate(DB.settings.lastBackupAt.slice(0,10))}). You're up to date.</div>`;
  }
  html += `<button class="btn" onclick="exportBackup();render();">Take Backup Now</button></div>`;

  html += `<div class="card"><h3>Demo Data</h3>`;
  if(DB.settings.demoDataLoaded){
    html += `<p class="hint">Sample demo records are currently in the app (members named "(DEMO)"). They are tagged internally and kept completely separate from real figures, so removing them never touches genuine records.</p>
    <button class="btn secondary" onclick="clearDemoData()">Clear Demo Data</button>`;
  } else {
    html += `<p class="hint">No demo data is loaded. Only real records are in the app.</p>
    <button class="btn secondary" onclick="loadDemoData()">Load Sample Demo Data</button>`;
  }
  html += `</div>`;

  html += `<div class="card"><h3>Device & Browser</h3>${tbl(['Check','Result'],[
    ['Local storage available', (typeof(Storage)!=='undefined') ? 'Yes' : 'No'],
    ['Network status', (typeof navigator!=='undefined' && navigator.onLine!==undefined) ? (navigator.onLine?'Online':'Offline (app still fully usable)') : 'Unknown'],
    ['Closed accounting periods', DB.closedPeriods.length ? DB.closedPeriods.join(', ') : 'None'],
    ['Total transactions recorded', DB.transactions.length]
  ])}</div>`;

  html += `<div class="card"><h3>Data Quality Detail</h3><div style="margin-top:4px">${dqSummaryRow(dq)}</div><div style="margin-top:8px"><a onclick="go('dataquality')" style="cursor:pointer">Open full Data Quality Check →</a></div></div>`;
  return html;
}

/* ============================================================ GRADING */
// Performance indicators only — meetings, attendance, savings, loan recovery. Bookkeeping/data
// quality is deliberately NOT averaged into this score (see item 17): a good-performing SHG
// should not look weak just because one field is incomplete, and a badly-kept SHG should not
// look good just because collections happened to come in. The two are reported side by side.
function computeGrading(ym){
  const [y,m] = ym.split('-').map(Number);
  const from = ym+'-01';
  const lastDay = new Date(y, m, 0).getDate();
  const to = ym+'-'+String(lastDay).padStart(2,'0');
  const monthMeetings = DB.meetings.filter(mt=>mt.date>=from && mt.date<=to);
  const freq = DB.profile.meetingFrequency||'Monthly';
  const scheduled = freq==='Weekly'?4:(freq==='Fortnightly'?2:1);
  const meetingRegularity = Math.min(100, scheduled? (monthMeetings.length/scheduled*100) : 100);
  const totalMembers = activeMembers().length || 1;
  const attendanceSum = monthMeetings.reduce((s,mt)=>s+(mt.present||0),0);
  const attendancePct = monthMeetings.length ? Math.min(100, attendanceSum/(monthMeetings.length*totalMembers)*100) : 0;
  const savers = new Set();
  DB.transactions.filter(t=>t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS').forEach(t=>savers.add(t.memberId));
  const savingsRegularity = totalMembers? (savers.size/totalMembers*100) : 0;
  let principalRecovered = 0, principalDue = 0;
  DB.transactions.filter(t=>t.date>=from && t.date<=to && t.credit==='MEMBER_LOANS').forEach(t=>principalRecovered+=t.amount);
  DB.loans.filter(l=>l.status!=='Closed' && l.nextDueDate && l.nextDueDate>=from && l.nextDueDate<=to).forEach(l=>principalDue += (l.principal/(l.instalments||1)));
  const loanRecovery = principalDue>0 ? Math.min(100, principalRecovered/principalDue*100) : 100;
  // Each indicator carries its own `basis` — the exact source figures and formula behind the
  // percentage, in the assessor's own numbers, so where every mark came from is always visible,
  // not just when a score falls short (see viewGrading()). Never a separate estimate — every
  // number here is the same one already used to compute `value` just above it.
  const indicators = [
    {key:'meetings', label:'Meeting Regularity', value:meetingRegularity,
      basis: monthMeetings.length+' meeting(s) held ÷ '+scheduled+' scheduled this month (meeting frequency: '+freq+') = '+meetingRegularity.toFixed(1)+'%. From Meetings dated '+from+' to '+to+'.'},
    {key:'attendance', label:'Attendance', value:attendancePct,
      basis: monthMeetings.length ? (attendanceSum+' member-visits recorded across '+monthMeetings.length+' meeting(s) ÷ '+(monthMeetings.length*totalMembers)+' possible ('+totalMembers+' active members × '+monthMeetings.length+' meeting(s)) = '+attendancePct.toFixed(1)+'%.') : 'No meetings recorded this month, so attendance cannot be computed (shown as 0%).'},
    {key:'savings', label:'Savings Regularity', value:savingsRegularity,
      basis: savers.size+' of '+totalMembers+' active member(s) made at least one savings entry (credit to Member Savings) between '+from+' and '+to+' = '+savingsRegularity.toFixed(1)+'%.'},
    {key:'recovery', label:'Loan Recovery', value:loanRecovery,
      basis: principalDue>0 ? (rupee(principalRecovered)+' principal recovered (Loan Repayment entries, '+from+' to '+to+') ÷ '+rupee(principalDue)+' due (loans with a next-instalment due date falling in this month) = '+loanRecovery.toFixed(1)+'%.') : 'No loan instalment fell due this month, so full marks are given by default (nothing to recover against).'}
  ];
  const overall = indicators.reduce((s,i)=>s+i.value,0)/indicators.length;

  // Data Quality is calculated separately and can block a grade from being issued at all.
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length, dqAmber = dq.filter(i=>i.sev==='amber').length;
  const dqStatus = dqRed>0 ? 'red' : (dqAmber>0 ? 'amber' : 'green');
  const gradePending = dqRed>0;
  const grade = gradePending ? null : (overall>=80?'A':(overall>=60?'B':(overall>=40?'C':'D')));

  return { ym, indicators, overall, grade, gradePending,
    dqStatus, dqRed, dqAmber, exceptions: dqRed, ruleVersion: DB.grading.ruleVersion };
}
// ---------------------------------------------------------------------------------------------
// Panchsutra — the five fixed, universally-recognised principles of a good DAY-NRLM SHG (regular
// meetings, regular savings, regular inter-loaning, timely repayment, and up-to-date books of
// accounts). Unlike the Local Grading Framework above, this is not configurable — it is the same
// five sutras everywhere, computed straight from this SHG's own ledgers for the Dashboard's
// at-a-glance Panchsutra chart. It never feeds into, and is never fed by, the configurable
// grading score or the official NABARD format above/below — a separate, purely illustrative view.
// Every month from the earliest meeting/transaction on file through the current month, newest
// first — the choices offered by the Panchsutra chart's Month selector. Always includes the
// current month even when it has no activity yet, so switching back to it after looking at an
// earlier month is always possible.
function panchsutraMonthOptions(){
  const dates = [];
  DB.meetings.forEach(mt=>{ if(mt.date) dates.push(mt.date); });
  DB.transactions.forEach(t=>{ if(t.date) dates.push(t.date); });
  const earliestYm = dates.length ? monthKey(dates.reduce((a,b)=>a<b?a:b)) : monthKey(todayStr());
  const months = [];
  let cursor = monthKey(todayStr());
  while(true){
    months.push(cursor);
    if(cursor<=earliestYm || months.length>=240) break; // 240 = 20 years, a generous safety cap
    cursor = addMonths(cursor+'-01', -1).slice(0,7);
  }
  return months;
}
function updatePanchsutraMonth(val){ PANCHSUTRA_UI_YM = val; render(); }
function computePanchsutra(ym){
  const [y,m] = ym.split('-').map(Number);
  const from = ym+'-01';
  const lastDay = new Date(y, m, 0).getDate();
  const to = ym+'-'+String(lastDay).padStart(2,'0');
  const totalMembers = activeMembers().length || 1;

  // 1. Regular Meetings — meetings actually held this month vs. the SHG's own declared frequency.
  const monthMeetings = DB.meetings.filter(mt=>mt.date>=from && mt.date<=to);
  const freq = DB.profile.meetingFrequency||'Monthly';
  const scheduled = freq==='Weekly'?4:(freq==='Fortnightly'?2:1);
  const meetings = scheduled ? Math.min(100, monthMeetings.length/scheduled*100) : 100;

  // 2. Regular Savings — share of active members who saved at least once this month.
  const savers = new Set();
  DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS').forEach(t=>savers.add(t.memberId));
  const savings = Math.min(100, savers.size/totalMembers*100);

  // 3. Regular Inter-loaning — how actively the group's own corpus is being circulated as loans to
  // members this month (the same "velocity of lending" idea the official NABARD format scores;
  // 1.5x the average corpus lent out in a month is treated as full marks, same as that format).
  const lent = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.type==='Disbursement').reduce((s,t)=>s+t.amount,0);
  const avgCorpus = calculateAverageCorpus(from, to).average;
  const interLoaning = avgCorpus>0 ? Math.min(100, (lent/avgCorpus)/1.5*100) : (lent>0?100:0);

  // 4. Timely Repayment — principal actually recovered this month vs. principal that fell due.
  let demand = 0;
  DB.loans.forEach(l=>{ generateLoanSchedule(l.id, to).filter(s=>s.dueDate>=from && s.dueDate<=to).forEach(s=>{ demand += s.principalDue; }); });
  const recovered = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_LOANS').reduce((s,t)=>s+t.amount,0);
  const repayment = demand>0.5 ? Math.min(100, recovered/demand*100) : 100;

  // 5. Updated Books of Accounts — this app's own Data Quality Check, the same red/amber/green
  // status already shown on the Grading and Data Quality screens (never a separate judgement).
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length, dqAmber = dq.filter(i=>i.sev==='amber').length;
  const dqStatus = dqRed>0 ? 'red' : (dqAmber>0 ? 'amber' : 'green');
  const books = dqStatus==='green' ? 100 : (dqStatus==='amber' ? 70 : 30);

  const sutras = [
    {key:'meetings', label:'Regular Meetings', value:Math.round(meetings*10)/10},
    {key:'savings', label:'Regular Savings', value:Math.round(savings*10)/10},
    {key:'interloaning', label:'Regular Inter-loaning', value:Math.round(interLoaning*10)/10},
    {key:'repayment', label:'Timely Repayment', value:Math.round(repayment*10)/10},
    {key:'books', label:'Updated Books of Accounts', value:books}
  ];
  const overall = Math.round(sutras.reduce((s,x)=>s+x.value,0)/sutras.length*10)/10;
  return { ym, sutras, overall, dqStatus };
}
// The Dashboard's Panchsutra chart always shows a rolling window ending at `toYm` (the current
// month in practice) rather than a single month, so a brand-new month with zero activity yet never
// makes an otherwise-healthy SHG look like it suddenly collapsed to 0%. Each of the five pillars is
// simply the average of that same pillar's own monthly score (computePanchsutra above, unchanged)
// across the window — this keeps every existing per-month formula exactly as-is and only changes
// how many months feed the chart. The window is capped to however much history the SHG actually
// has (from its formation date or its earliest meeting/transaction, whichever is earliest on file),
// so a newly formed SHG with only 2 months of records is averaged over those 2 months, not dragged
// down by 4 phantom empty months that predate the SHG's own existence.
function computePanchsutraRange(toYm, months){
  months = months || 6;
  const dates = [];
  if(DB.profile.formationDate) dates.push(DB.profile.formationDate);
  DB.meetings.forEach(mt=>{ if(mt.date) dates.push(mt.date); });
  DB.transactions.forEach(t=>{ if(t.date) dates.push(t.date); });
  const earliestYm = dates.length ? monthKey(dates.reduce((a,b)=>a<b?a:b)) : toYm;
  const ymList = [];
  let cursor = toYm;
  for(let i=0;i<months;i++){
    if(cursor < earliestYm) break;
    ymList.unshift(cursor);
    cursor = addMonths(cursor+'-01', -1).slice(0,7);
  }
  if(!ymList.length) ymList.push(toYm);
  const monthly = ymList.map(ym=>computePanchsutra(ym));
  const sutras = monthly[0].sutras.map((s0,i)=>{
    const avg = monthly.reduce((s,m)=>s+m.sutras[i].value,0)/monthly.length;
    return { key:s0.key, label:s0.label, value:Math.round(avg*10)/10 };
  });
  const overall = Math.round(sutras.reduce((s,x)=>s+x.value,0)/sutras.length*10)/10;
  // Bookkeeping/Data Quality is a live status, not a historical trend — show the current (most
  // recent month's) status rather than averaging it, since "70% green" has no real meaning.
  const dqStatus = monthly[monthly.length-1].dqStatus;
  return { fromYm: ymList[0], toYm: ymList[ymList.length-1], months: ymList, sutras, overall, dqStatus };
}
// Renders the five Panchsutra scores as a pentagon radar chart — plain inline SVG, no charting
// library, consistent with the rest of this offline single-file app. Colors are the literal hex
// values behind this app's own --border/--muted/--text/--green/--amber/--red/--accent tokens
// (spelled out rather than referenced with var(), so the chart renders correctly even on older
// mobile browsers that don't resolve CSS custom properties inside plain SVG attributes). Only two
// polygons are ever drawn (the SHG's actual scores vs. the 100% target) — never more — because a
// radar chart with many overlapping series is unreadable; every vertex also carries its own
// number label so the reader never has to eyeball the (visually distortable) polygon area alone.
// Short axis labels for the chart only — the full formal sutra name (used everywhere else: the
// table right below the chart, the audit trail, etc.) simply does not fit next to a 5-axis pentagon
// without running off the edge, which is a known space constraint of this chart shape, not a
// reason to shorten the name anywhere the name is the point.
const PANCHSUTRA_SHORT_LABELS = {meetings:'Meetings', savings:'Savings', interloaning:'Inter-loaning', repayment:'Repayment', books:'Bookkeeping'};
function panchsutraRadarSVG(sutras){
  const cx=195, cy=165, R=88;
  const n = sutras.length;
  const angleFor = i => (-90 + i*(360/n)) * Math.PI/180;
  const pt = (i, r) => [cx + r*Math.cos(angleFor(i)), cy + r*Math.sin(angleFor(i))];
  const sevColor = v => v>=80?'#1B7A4C':(v>=50?'#A6650C':'#B23A3A');
  const ringPolys = [25,50,75,100].map(r=>{
    const pts = sutras.map((_,i)=>pt(i, R*r/100).map(v=>v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#D9E1E8" stroke-width="1"/>`;
  }).join('');
  const axisLines = sutras.map((_,i)=>{
    const [x,y] = pt(i,R);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#D9E1E8" stroke-width="1"/>`;
  }).join('');
  const targetPts = sutras.map((_,i)=>pt(i,R).map(v=>v.toFixed(1)).join(',')).join(' ');
  const actualPts = sutras.map((s,i)=>{ const r = R*Math.max(0,Math.min(100,s.value))/100; return pt(i,r).map(v=>v.toFixed(1)).join(','); }).join(' ');
  const dots = sutras.map((s,i)=>{
    const r = R*Math.max(0,Math.min(100,s.value))/100;
    const [x,y] = pt(i,r);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${sevColor(s.value)}" stroke="#fff" stroke-width="1.5"><title>${esc(s.label)}: ${s.value.toFixed(1)}%</title></circle>`;
  }).join('');
  const labels = sutras.map((s,i)=>{
    const [x,y] = pt(i, R+32);
    let anchor='middle';
    if(x > cx+8) anchor='start'; else if(x < cx-8) anchor='end';
    const dy = y < cy-8 ? -2 : (y > cy+8 ? 12 : 4);
    const shortLabel = PANCHSUTRA_SHORT_LABELS[s.key] || s.label;
    return `<text x="${x.toFixed(1)}" y="${(y+dy).toFixed(1)}" text-anchor="${anchor}" font-size="11" font-weight="600" fill="#1B2733">${esc(shortLabel)}</text>
      <text x="${x.toFixed(1)}" y="${(y+dy+14).toFixed(1)}" text-anchor="${anchor}" font-size="12.5" font-weight="700" fill="${sevColor(s.value)}">${s.value.toFixed(0)}%</text>`;
  }).join('');
  return `<svg viewBox="0 0 390 330" width="100%" style="max-width:400px;height:auto;display:block;margin:0 auto" role="img" aria-label="Panchsutra radar chart comparing this SHG's five sutra scores against the 100% target">
    ${ringPolys}${axisLines}
    <polygon points="${targetPts}" fill="none" stroke="#5B6B7A" stroke-width="1.5" stroke-dasharray="4,3"/>
    <polygon points="${actualPts}" fill="#2E6F9E" fill-opacity="0.18" stroke="#2E6F9E" stroke-width="2"/>
    ${dots}${labels}
  </svg>`;
}
/* ---------------- Official NABARD SHG Grading — Format 1 (Fresh Linkage) & Format 2 (Repeat
   Linkage), reproduced exactly (indicators, allotted marks, formulas and grade bands) from the
   proforma supplied by the user. This is additive — it does not replace the configurable Local
   Grading Framework above. Everything the app already records is auto-filled from the same
   central functions used elsewhere (ledger, generateLoanSchedule, runDataQuality). All six
   Record Keeping registers, including Resolution Book and Individual Pass Book, are prepared
   automatically by this app and so are auto-scored too. Only interest-servicing timing and
   overdrawing occasions on a Cash Credit account (Repeat Linkage only) remain manual, clearly
   marked, and are never guessed, since those depend on the bank's own CC statement. */
const NABARD_FORMATS = {
  fresh: { label:'Format 1 — SHG Grading Format for Fresh Linkage',
    meetingHoldMarks:10, attendanceMarks:10, savingsMarks:10,
    velocityMarks:20, velocityBands:[{min:1.5,marks:20},{min:1.0,marks:15},{min:0.5,marks:10},{min:0.2,marks:5},{min:0,marks:0}],
    repaymentMarks:20,
    recordKeeping:{resolutionBook:4,cashBook:8,savingsLedger:4,loanLedger:4,generalLedger:6,passBook:4},
    ccOps:null },
  repeat: { label:'Format 2 — SHG Grading Format for Repeat Linkage',
    meetingHoldMarks:5, attendanceMarks:5, savingsMarks:10,
    velocityMarks:10, velocityBands:[{min:1.5,marks:10},{min:1.0,marks:7},{min:0.5,marks:5},{min:0.2,marks:2},{min:0,marks:0}],
    repaymentMarks:15,
    recordKeeping:{resolutionBook:4,cashBook:8,savingsLedger:4,loanLedger:4,generalLedger:6,passBook:4},
    ccOps:{transactionsMarks:10, interestServicingMarks:10, overdrawingMarks:5} }
};
const NABARD_RECORD_LABELS = {resolutionBook:'Meeting Resolution Book', cashBook:'Cash Book', savingsLedger:'Savings Ledger', loanLedger:'Loan Ledger', generalLedger:'General Ledger', passBook:'Individual Pass Book'};
const NABARD_RECORD_AUTO = {resolutionBook:true, cashBook:true, savingsLedger:true, loanLedger:true, generalLedger:true, passBook:true}; // all six registers are prepared automatically by this app (Resolution Book via Minutes of Meeting, Individual Pass Book via Member Statement, etc.) so all are auto-scored from Data Quality status — none require manual assessor confirmation
function nabardSixMonthsAgo(dateStr){ const d=new Date(dateStr+'T00:00:00'); d.setMonth(d.getMonth()-6); return d.toISOString().slice(0,10); }
function nabardPeriodMonths(from,to){ const days=(new Date(to+'T00:00:00')-new Date(from+'T00:00:00'))/86400000; return Math.max(1, Math.round(days/30.44)); }
let NABARD_UI = null;
function nabardUI(){
  if(!NABARD_UI){ const to = todayStr(); NABARD_UI = { format:'fresh', from: nabardSixMonthsAgo(to), to,
    recordKeeping:{resolutionBook:null, passBook:null}, ccTier:{interestServicing:null, overdrawing:null} }; }
  return NABARD_UI;
}
function updateNabardUIField(field, val){ const u = nabardUI(); u[field] = val; render(); }
function updateNabardRecord(key, val){ const u = nabardUI(); u.recordKeeping[key] = val===''?null:parseFloat(val); render(); }
function updateNabardCCTier(key, val){ const u = nabardUI(); u.ccTier[key] = val===''?null:val; render(); }
// Auto-assesses the two normally-manual CC operations criteria straight from this SHG's own CC
// ledger and the slab-wise interest engine above, so an assessor doesn't have to separately dig
// through bank statements for facts this app already has on record:
//  - Servicing of Interest: total interest actually computed as due (via computeBankLoanInterestSlabwise)
//    for the period vs total 'Bank Loan Interest' payments actually posted, and how promptly the
//    last such payment followed the period end.
//  - Overdrawing: whether the CC's own daily outstanding balance (same engine, month by month)
//    ever exceeded its sanctioned limit during the period.
function autoAssessCCOps(ccLoan, from, to){
  if(!ccLoan) return null;
  const months = [];
  { let d = new Date(from+'T00:00:00'); const end = new Date(to+'T00:00:00'); d.setDate(1);
    while(d<=end){
      const y=d.getFullYear(), mo=d.getMonth();
      const mStart = new Date(y,mo,1).toISOString().slice(0,10);
      const mEnd = new Date(y,mo+1,0).toISOString().slice(0,10);
      months.push({ from: mStart<from?from:mStart, to: mEnd>to?to:mEnd });
      d.setMonth(d.getMonth()+1);
    }
  }
  let overdrawnMonths = 0;
  months.forEach(m=>{
    const calc = computeBankLoanInterestSlabwise(ccLoan.id, m.from, m.to);
    const maxBal = Math.max(calc.openingBalance||0, ...calc.segments.map(s=>s.balance));
    if(maxBal > ccLoan.sanctionedAmount + 0.5) overdrawnMonths++;
  });
  const overdrawing = overdrawnMonths===0 ? 'never' : (overdrawnMonths<=2 ? 'two' : 'more');

  const dueCalc = computeBankLoanInterestSlabwise(ccLoan.id, from, to);
  const totalDue = dueCalc.total;
  const interestPayments = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.bankLoanId===ccLoan.id && t.type==='Bank Loan Interest' && t.date>=from)
    .sort((a,b)=>a.date<b.date?-1:1);
  const totalPaid = Math.round(interestPayments.reduce((s,t)=>s+t.amount,0)*100)/100;
  let interestServicing;
  if(totalDue<=0.5) interestServicing = 'within1'; // nothing was actually due in this period
  else if(totalPaid < totalDue*0.9) interestServicing = 'after2'; // materially unpaid against what's actually due
  else {
    const lastPay = interestPayments.length ? interestPayments[interestPayments.length-1].date : null;
    const daysAfter = lastPay ? Math.round((new Date(lastPay+'T00:00:00')-new Date(to+'T00:00:00'))/86400000) : 9999;
    interestServicing = daysAfter<=31 ? 'within1' : (daysAfter<=62 ? 'within2' : 'after2');
  }
  return { overdrawnMonths, overdrawing, totalDue, totalPaid, interestServicing };
}
function computeNabardOfficialGrading(){
  const u = nabardUI();
  const cfg = NABARD_FORMATS[u.format];
  const from = u.from, to = u.to;

  // 1. Regularity of Meetings
  const meetings = DB.meetings.filter(mt=>mt.date>=from && mt.date<=to);
  const freq = DB.profile.meetingFrequency||'Monthly';
  const months = nabardPeriodMonths(from,to);
  const perMonth = parseFloat(DB.profile.meetingsRequiredPerMonth) || (freq==='Weekly'?4.33:(freq==='Fortnightly'?2.17:1));
  const meetingsRequired = Math.max(1, Math.round(months*perMonth));
  const meetingsHeld = meetings.length;
  const meetingHoldScore = Math.round(Math.min(cfg.meetingHoldMarks, (meetingsHeld/meetingsRequired)*cfg.meetingHoldMarks)*100)/100;

  const totalMembers = activeMembers().length || 1;
  const avgAttended = meetings.length ? meetings.reduce((s,mt)=>s+(mt.present||0),0)/meetings.length : 0;
  const attendanceScore = Math.round(Math.min(cfg.attendanceMarks, (avgAttended/totalMembers)*cfg.attendanceMarks)*100)/100;

  // 2. Regularity of Savings
  const savingsDeposited = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_SAVINGS').reduce((s,t)=>s+t.amount,0);
  const compulsory = parseFloat(DB.profile.compulsorySavingAmount)||0;
  const savingsRequired = Math.round(compulsory*meetingsRequired*totalMembers*100)/100;
  const savingsNA = savingsRequired<=0;
  const savingsScore = savingsNA ? null : Math.round(Math.min(cfg.savingsMarks, (savingsDeposited/savingsRequired)*cfg.savingsMarks)*100)/100;

  // 3. Velocity of Lending to members from Group Corpus = Amount lent / Average Group Corpus.
  // Average Group Corpus = (Opening Corpus + Closing Corpus) / 2 for the period selected above —
  // a real historical figure computed from the ledger itself (see calculateAverageCorpus()), not
  // an approximation using today's corpus regardless of which period was asked for.
  const lent = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.type==='Disbursement').reduce((s,t)=>s+t.amount,0);
  const corpusInfo = calculateAverageCorpus(from, to);
  const avgCorpus = corpusInfo.average;
  const velocity = avgCorpus>0 ? lent/avgCorpus : 0;
  let velocityScore = 0;
  for(const band of cfg.velocityBands){ if(velocity>=band.min){ velocityScore = band.marks; break; } }

  // 4. Regularity in Repayment of loan by members = Recovery against Demand
  let demand=0;
  DB.loans.forEach(l=>{ generateLoanSchedule(l.id, to).filter(s=>s.dueDate>=from && s.dueDate<=to).forEach(s=>{ demand += s.principalDue; }); });
  demand = Math.round(demand*100)/100;
  const recovery = Math.round(DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.date>=from && t.date<=to && t.credit==='MEMBER_LOANS').reduce((s,t)=>s+t.amount,0)*100)/100;
  const repaymentNA = demand<=0;
  const repaymentScore = repaymentNA ? cfg.repaymentMarks : Math.round(Math.min(cfg.repaymentMarks, (recovery/demand)*cfg.repaymentMarks)*100)/100;

  // 5. Updated Record Keeping
  const dq = runDataQuality();
  const dqRed = dq.filter(i=>i.sev==='red').length;
  const recordRows = Object.keys(cfg.recordKeeping).map(key=>{
    const allotted = cfg.recordKeeping[key];
    let earned, status;
    if(NABARD_RECORD_AUTO[key]){
      earned = dqRed>0 ? allotted/2 : allotted; status = dqRed>0 ? 'Maintained, but not up to date (Data Quality issues open)' : 'Maintained up to date (kept automatically by this app)';
    } else {
      const manualVal = u.recordKeeping[key];
      earned = manualVal==null ? null : (manualVal>=1?allotted:(manualVal>=0.5?allotted/2:0));
      status = manualVal==null ? 'Not yet assessed' : (manualVal>=1?'Maintained up to date':(manualVal>=0.5?'Maintained, but not up to date':'Not maintained'));
    }
    return {key, label:NABARD_RECORD_LABELS[key], allotted, earned, auto:NABARD_RECORD_AUTO[key], status};
  });
  const recordAssessedAll = recordRows.every(r=>r.earned!=null);
  const recordScore = recordRows.reduce((s,r)=>s+(r.earned||0),0);
  const recordTotal = Object.values(cfg.recordKeeping).reduce((s,v)=>s+v,0);

  // 6. Operations in Cash Credit/Term Loan A/c and Credit history (Repeat Linkage only)
  let ccOps = null;
  if(cfg.ccOps){
    const ccLoan = DB.bankLoans.find(b=>b.type==='CC');
    let txnCount = null;
    if(ccLoan){
      txnCount = DB.transactions.filter(t=>!t.reversed && !t.reversalOf && t.bankLoanId===ccLoan.id && t.date>=from && t.date<=to).length;
    }
    const txnScore = txnCount==null ? null : (txnCount>=12?cfg.ccOps.transactionsMarks:(txnCount>=6?Math.round(cfg.ccOps.transactionsMarks*0.6):0));
    const interestTierMap = {within1:cfg.ccOps.interestServicingMarks, within2:Math.round(cfg.ccOps.interestServicingMarks*0.6), after2:0};
    const overdrawTierMap = {never:cfg.ccOps.overdrawingMarks, two:Math.round(cfg.ccOps.overdrawingMarks*0.6), more:0};
    // Auto-assess both tiers from the SHG's own actual CC ledger (drawal/repayment/interest
    // postings and the interest-slab engine above) — the app's own accounting data, never a
    // separate guess. A manual override in u.ccTier (the assessor explicitly picking a tier) always
    // wins over the auto-computed one, since the bank's own statement is the final authority.
    const auto = ccLoan ? autoAssessCCOps(ccLoan, from, to) : null;
    const interestTier = u.ccTier.interestServicing || (auto && auto.interestServicing);
    const overdrawTier = u.ccTier.overdrawing || (auto && auto.overdrawing);
    const interestScore = interestTier ? interestTierMap[interestTier] : null;
    const overdrawScore = overdrawTier ? overdrawTierMap[overdrawTier] : null;
    ccOps = { hasCC: !!ccLoan, txnCount, txnScore, interestScore, overdrawScore, auto,
      interestTier, overdrawTier, interestAuto: !u.ccTier.interestServicing, overdrawAuto: !u.ccTier.overdrawing,
      total: (txnScore||0)+(interestScore||0)+(overdrawScore||0),
      allAssessed: txnScore!=null && interestScore!=null && overdrawScore!=null };
  }

  const pendingParts = [];
  if(savingsNA) pendingParts.push('Set a Compulsory Savings amount in SHG Profile to score Regularity of Savings');
  if(!recordAssessedAll) pendingParts.push('Record Keeping could not be auto-assessed — check Data Quality');
  if(ccOps && !ccOps.allAssessed) pendingParts.push('Confirm Cash Credit operations details below');

  const overall = Math.round((meetingHoldScore+attendanceScore+(savingsScore||0)+velocityScore+repaymentScore+recordScore+(ccOps?ccOps.total:0))*100)/100;
  const grade = pendingParts.length ? null : (overall>=80?'A':(overall>=70?'B':(overall>=60?'C':'D')));

  return { format:u.format, cfg, from, to, months, meetingsRequired, meetingsHeld, meetingHoldScore, attendanceScore, avgAttended, totalMembers,
    savingsDeposited, savingsRequired, savingsNA, savingsScore,
    lent, avgCorpus, corpusOpening:corpusInfo.opening, corpusOpeningDate:corpusInfo.openingDate, corpusClosing:corpusInfo.closing, velocity, velocityScore,
    demand, recovery, repaymentNA, repaymentScore,
    recordRows, recordScore, recordTotal, recordAssessedAll,
    ccOps, pendingParts, overall, grade };
}
function saveNabardOfficialGrading(){
  const g = computeNabardOfficialGrading();
  if(!DB.grading.nabardHistory) DB.grading.nabardHistory = [];
  const id = nextId('NGRD');
  DB.grading.nabardHistory.push({ id, format:g.format, from:g.from, to:g.to, overall:g.overall, grade:g.grade, savedAt: nowStamp(), savedBy: DB.settings.currentUserName });
  saveDB();
  logAudit('NABARD_GRADE_SAVED', NABARD_FORMATS[g.format].label+' ('+g.from+' to '+g.to+'): '+(g.grade||'Pending')+' — '+g.overall.toFixed(1)+' marks');
  flash('ok','NABARD-format grading saved to history.');
  render();
}
function viewGrading(){
  let html = `<div class="section-title"><h2>SHG Grading</h2></div>`;
  html += `<div class="msg info">Configurable/Local Grading Framework — Not an Official Government Grade. Grading Framework Version: ${esc(DB.grading.ruleVersion)}. If your SRLM/DAY-NRLM issues an official grading format, the weights and indicators below can be reconfigured to match it exactly in Settings.</div>`;
  const ym = monthKey(todayStr());
  const g = computeGrading(ym);
  html += `<div class="card"><h3>Current Month — ${ym}</h3>
    <div class="grid cols3">
      ${g.gradePending ? stat('Performance Grade', 'Pending', true) : stat('Performance Grade', g.grade)}
      ${stat('Performance Score', g.overall.toFixed(1)+'%')}
      ${stat('Data Quality', g.dqStatus==='green'?'Green':(g.dqStatus==='amber'?'Amber':'Red'), g.dqStatus!=='green')}
    </div>
    ${g.gradePending ? `<div class="msg err" style="margin-top:10px">Grade Pending — Data correction required. ${g.dqRed} critical data-quality issue(s) must be resolved before a reliable grade can be issued. <a style="cursor:pointer" onclick="go('dataquality')">Open Data Quality Check →</a></div>` : ''}
    <div style="margin-top:12px">${g.indicators.map(i=>{
      const sev = i.value>=80?'green':(i.value>=50?'amber':'red');
      return `<div class="qcard" style="margin-bottom:8px"><span class="dot ${sev}"></span><b>${esc(i.label)}</b> — ${i.value.toFixed(1)}%
        ${i.basis?`<div class="hint" style="margin-top:4px"><b>How this was calculated:</b> ${esc(i.basis)}</div>`:''}
        ${i.value<80?`<div class="hint" style="margin-top:4px">${gradingAction(i.key)}</div>`:''}</div>`;
    }).join('')}
    <div class="qcard" style="margin-bottom:8px"><span class="dot ${g.dqStatus}"></span><b>Data Quality (Bookkeeping)</b> — ${g.dqStatus==='green'?'No issues':(g.dqRed+' critical, '+g.dqAmber+' warning(s)')}
      <div class="hint" style="margin-top:4px">Shown separately from the performance score, per item 17 — a data gap should be visible without unfairly lowering a genuinely good performance grade.</div></div>
    </div>
    <button class="btn" style="margin-top:8px" onclick="saveGradeSnapshot('${ym}')">Save this Month's Grade to History</button>
  </div>`;

  const hist = Object.values(DB.grading.history).sort((a,b)=>a.ym<b.ym?-1:1);
  html += `<div class="card"><h3>Monthly Grading History</h3>`;
  html += hist.length ? tbl(['Month','Performance Grade','Score','Data Quality','Framework Version',''], hist.map((h,i)=>{
    const prev = hist[i-1];
    const change = prev ? (h.overall>prev.overall?'↑':(h.overall<prev.overall?'↓':'—')) : '—';
    return [h.ym, (h.gradePending?'Pending':h.grade)+' '+change, h.overall.toFixed(1)+'%',
      badge(h.dqStatus==='green'?'Green':(h.dqStatus==='amber'?'Amber':'Red'), h.dqStatus==='green'?'green':(h.dqStatus==='amber'?'amber':'red')),
      h.ruleVersion, h.revisions&&h.revisions.length ? `<a style="cursor:pointer;font-size:12px" onclick="showGradeRevisions('${h.ym}')">${h.revisions.length} revision(s)</a>` : ''];
  })) : `<div class="empty">No monthly grades saved yet.</div>`;
  html += `</div>`;

  html += viewPanchsutraPicker();
  html += viewNabardGrading();
  return html;
}
// The Dashboard's Panchsutra chart always shows a rolling last-6-months view (see
// computePanchsutraRange()) and deliberately has no period picker, so it never looks "stuck" on
// an old or empty month. A user who wants the Panchsutra view for one specific month instead comes
// here — the SHG Grading screen — and picks it from this dropdown.
function viewPanchsutraPicker(){
  const months = panchsutraMonthOptions();
  const ym = PANCHSUTRA_UI_YM && months.includes(PANCHSUTRA_UI_YM) ? PANCHSUTRA_UI_YM : months[0];
  const ps = computePanchsutra(ym);
  return `<div class="card"><h3>Panchsutra — Specific Month</h3>
    <p class="hint">The Dashboard shows a rolling average of the last 6 months. To check the five DAY-NRLM pillars for one specific month instead, pick it here.</p>
    <div class="field" style="max-width:260px"><label>Month</label><select onchange="updatePanchsutraMonth(this.value)">
      ${months.map(m=>`<option value="${m}" ${m===ym?'selected':''}>${esc(monthLabel(m))}</option>`).join('')}
    </select></div>
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:18px;margin-top:10px">
      ${panchsutraRadarSVG(ps.sutras)}
    </div>
    ${tbl(['Sutra','Score',''], ps.sutras.map(s=>[esc(s.label), rightCell(s.value.toFixed(1)+'%'), badge(s.value>=80?'Good':(s.value>=50?'Needs Attention':'Weak'), s.value>=80?'green':(s.value>=50?'amber':'red'))]))}
    <p class="hint" style="margin-top:6px">Overall Panchsutra Score for ${esc(monthLabel(ym))}: <b>${ps.overall.toFixed(1)}%</b></p>
  </div>`;
}
// Explains, in the assessor's own numbers, exactly which indicators are short of full marks,
// why (drawn from the same figures already computed for the grading table — never a separate
// guess), and what concrete action would close each gap. This is what "reasons + how to reach
// 100%" means in practice: every mark lost is accounted for, one row at a time.
function nabardGradingGaps(g){
  const gaps = [];
  const pct = (a,b)=> b>0 ? Math.round(a/b*1000)/10 : 0;
  if(g.meetingHoldScore < g.cfg.meetingHoldMarks){
    gaps.push({ label:'Regularity of Meeting — Holding', shortfall: Math.round((g.cfg.meetingHoldMarks-g.meetingHoldScore)*100)/100,
      reason: g.meetingsHeld+' meeting(s) held out of '+g.meetingsRequired+' required in the period ('+pct(g.meetingsHeld,g.meetingsRequired)+'% hold rate).',
      suggestion:'Hold and record every scheduled meeting without fail — reschedule rather than skip during festivals/harvest season, and log it the same day even if attendance is thin.' });
  }
  if(g.attendanceScore < g.cfg.attendanceMarks){
    gaps.push({ label:'Regularity of Meeting — Attendance', shortfall: Math.round((g.cfg.attendanceMarks-g.attendanceScore)*100)/100,
      reason:'Average attendance is '+g.avgAttended.toFixed(1)+' of '+g.totalMembers+' members ('+pct(g.avgAttended,g.totalMembers)+'%).',
      suggestion:'Follow up personally with members who miss meetings repeatedly; consider a meeting day/time more members can reliably attend.' });
  }
  if(g.savingsNA){
    gaps.push({ label:'Regularity of Savings', shortfall:null,
      reason:'No Compulsory Savings amount is set in SHG Profile, so this indicator cannot be scored at all.',
      suggestion:'Set the Compulsory Savings amount per member in SHG Profile — '+g.cfg.savingsMarks+' mark(s) here cannot be earned until it is set.' });
  } else if(g.savingsScore < g.cfg.savingsMarks){
    gaps.push({ label:'Regularity of Savings', shortfall: Math.round((g.cfg.savingsMarks-g.savingsScore)*100)/100,
      reason: rupee(g.savingsDeposited)+' deposited against '+rupee(g.savingsRequired)+' required ('+pct(g.savingsDeposited,g.savingsRequired)+'%).',
      suggestion:'Ensure every member deposits the full compulsory savings amount at every meeting — a gentle reminder or small fine before the meeting usually closes this gap fastest.' });
  }
  if(g.velocityScore < g.cfg.velocityMarks){
    gaps.push({ label:'Velocity of Lending', shortfall: Math.round((g.cfg.velocityMarks-g.velocityScore)*100)/100,
      reason:'Velocity of lending (amount lent ÷ average Group Corpus) is '+g.velocity.toFixed(2)+' — below the 1.5 threshold needed for full marks.',
      suggestion:'Lend out more of the SHG corpus to members with genuine, assessed credit needs (see Micro Credit Plan) rather than letting funds sit idle in savings/bank.' });
  }
  if(!g.repaymentNA && g.repaymentScore < g.cfg.repaymentMarks){
    gaps.push({ label:'Regularity in Repayment', shortfall: Math.round((g.cfg.repaymentMarks-g.repaymentScore)*100)/100,
      reason: rupee(g.recovery)+' recovered against '+rupee(g.demand)+' demand this period ('+pct(g.recovery,g.demand)+'%) — some instalments fell overdue.',
      suggestion:'Tighten follow-up on overdue instalments right in the meeting; consider making a member\'s next loan conditional on a clean repayment record on the current one.' });
  }
  g.recordRows.forEach(r=>{
    if(r.earned==null){
      gaps.push({ label:r.label, shortfall:null, reason:'Not yet assessed.', suggestion:'Confirm in the Record Keeping row above whether '+r.label+' is maintained up to date.' });
    } else if(r.earned < r.allotted){
      gaps.push({ label:r.label, shortfall: Math.round((r.allotted-r.earned)*100)/100,
        reason: r.auto ? 'Open Data Quality issue(s) are affecting this auto-scored register.' : (r.label+' is only partially, or not, maintained.'),
        suggestion: r.auto ? 'Resolve the critical issues flagged under Data Quality Check — this register then auto-scores full marks on its own.' : ('Bring '+r.label+' fully up to date and re-confirm it above.') });
    }
  });
  if(g.ccOps){
    if(!g.ccOps.hasCC){
      gaps.push({ label:'CC/TL Operations (all three parts)', shortfall:null,
        reason:'No Cash Credit facility is recorded under Bank Loan to SHG, so this entire '+(g.cfg.ccOps.transactionsMarks+g.cfg.ccOps.interestServicingMarks+g.cfg.ccOps.overdrawingMarks)+'-mark section cannot be scored.',
        suggestion:'Record the SHG\'s Cash Credit/Term Loan facility under Bank Loan to SHG to make this section scoreable.' });
    } else {
      if(g.ccOps.txnScore!=null && g.ccOps.txnScore < g.cfg.ccOps.transactionsMarks){
        gaps.push({ label:'CC/TL Operations — Transaction Frequency', shortfall: Math.round((g.cfg.ccOps.transactionsMarks-g.ccOps.txnScore)*100)/100,
          reason: g.ccOps.txnCount+' transaction(s) posted on the CC account this period — fewer than the 12 needed for full marks.',
          suggestion:'Route more of the SHG\'s routine banking activity through the CC account itself so it shows regular Dr/Cr movement.' });
      }
      if(g.ccOps.interestScore!=null && g.ccOps.interestScore < g.cfg.ccOps.interestServicingMarks){
        gaps.push({ label:'CC/TL Operations — Interest Servicing', shortfall: Math.round((g.cfg.ccOps.interestServicingMarks-g.ccOps.interestScore)*100)/100,
          reason:'Interest on the CC account is being serviced '+({within2:'within 2 months',after2:'more than 2 months after it falls due'}[g.ccOps.interestTier]||'late')+', not within 1 month.'+(g.ccOps.auto?(' (Auto-computed: ₹'+rupee(g.ccOps.auto.totalDue)+' due, ₹'+rupee(g.ccOps.auto.totalPaid)+' paid.)'):''),
          suggestion:'Pay the CC interest as soon as it is debited/computed — ideally within 1 month — rather than letting it accumulate.' });
      }
      if(g.ccOps.overdrawScore!=null && g.ccOps.overdrawScore < g.cfg.ccOps.overdrawingMarks){
        gaps.push({ label:'CC/TL Operations — Overdrawing', shortfall: Math.round((g.cfg.ccOps.overdrawingMarks-g.ccOps.overdrawScore)*100)/100,
          reason:'The CC account was overdrawn beyond its sanctioned limit on '+(g.ccOps.auto?(g.ccOps.auto.overdrawnMonths+' occasion(s)'):'more than 2 occasions')+' this period.',
          suggestion:'Track outstanding balance against the sanctioned limit before every drawal (see the slab-wise interest tool under Bank Loan to SHG) and stay within it.' });
      }
    }
  }
  gaps.sort((a,b)=> (b.shortfall==null?-1:b.shortfall) - (a.shortfall==null?-1:a.shortfall));
  return gaps;
}
function viewNabardGrading(){
  const u = nabardUI();
  const g = computeNabardOfficialGrading();
  let html = `<div class="card"><h3>NABARD SHG Grading — ${esc(g.cfg.label)}</h3>
    <div class="msg info">Reproduced exactly from the official proforma — indicators, allotted marks, formulas and grade bands (A: 80+, B: 70–79, C: 60–69, D: below 60; only A &amp; B graded SHGs are to be considered for credit linkage). All Record Keeping registers (including Resolution Book and Individual Pass Book) are prepared automatically by this app and scored auto, from the same Data Quality check used elsewhere. Only the Cash Credit account's interest-servicing timing and overdrawing occasions (Repeat Linkage only) still need the assessor's confirmation below, since those depend on the bank's own CC statement.</div>
    <div class="row">
      <div class="field"><label>Format</label><select onchange="updateNabardUIField('format', this.value)">
        <option value="fresh" ${u.format==='fresh'?'selected':''}>Format 1 — Fresh Linkage</option>
        <option value="repeat" ${u.format==='repeat'?'selected':''}>Format 2 — Repeat Linkage</option>
      </select></div>
      <div class="field"><label>Period From</label><input type="date" value="${u.from}" onchange="updateNabardUIField('from', this.value)"></div>
      <div class="field"><label>Period To</label><input type="date" value="${u.to}" onchange="updateNabardUIField('to', this.value)"></div>
    </div>
    <p class="hint">Usually the last 6 months. Currently: ${fmtDate(g.from)} to ${fmtDate(g.to)} (~${g.months} month(s)).</p>

    <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>S.</th><th>Indicator</th><th>Allotted Marks</th><th>Basis</th><th>Marks Obtained</th></tr></thead><tbody>
      <tr><td colspan="5"><b>1. Regularity of Meeting</b></td></tr>
      <tr><td>a</td><td>Regularity of holding meetings by SHG</td><td class="num">${g.cfg.meetingHoldMarks}</td>
        <td>${g.meetingsHeld} held / ${g.meetingsRequired} required (auto, from Meetings)</td><td class="num">${g.meetingHoldScore.toFixed(2)}</td></tr>
      <tr><td>b</td><td>Regularity of Attendance of members</td><td class="num">${g.cfg.attendanceMarks}</td>
        <td>Avg ${g.avgAttended.toFixed(1)} attended / ${g.totalMembers} members (auto)</td><td class="num">${g.attendanceScore.toFixed(2)}</td></tr>
      <tr><td colspan="5"><b>2. Regularity of Savings by members</b></td></tr>
      <tr><td>2</td><td>Regularity of Savings by members</td><td class="num">${g.cfg.savingsMarks}</td>
        <td>${g.savingsNA ? `<span class="hint">Set Compulsory Savings ₹/member in SHG Profile to compute this</span>` : rupee(g.savingsDeposited)+' deposited / '+rupee(g.savingsRequired)+' required (auto)'}</td>
        <td class="num">${g.savingsNA ? '—' : g.savingsScore.toFixed(2)}</td></tr>
      <tr><td colspan="5"><b>3. Velocity of Lending to members from Group Corpus</b></td></tr>
      <tr><td>3</td><td>Velocity of Lending (Amount lent ÷ Average Group Corpus)</td><td class="num">${g.cfg.velocityMarks}</td>
        <td>${rupee(g.lent)} lent ÷ ${rupee(g.avgCorpus)} Average Group Corpus = ${g.velocity.toFixed(2)} (auto)<br>
        <span class="hint">Average Group Corpus = (Opening Corpus ${rupee(g.corpusOpening)} as on ${fmtDate(g.corpusOpeningDate)} + Closing Corpus ${rupee(g.corpusClosing)} as on ${fmtDate(g.to)}) ÷ 2</span></td><td class="num">${g.velocityScore}</td></tr>
      <tr><td colspan="5"><b>4. Regularity in Repayment of loan by members</b></td></tr>
      <tr><td>4</td><td>Recovery against Demand</td><td class="num">${g.cfg.repaymentMarks}</td>
        <td>${g.repaymentNA ? 'No instalments fell due in this period — full marks (auto)' : rupee(g.recovery)+' recovered / '+rupee(g.demand)+' demand (auto)'}</td>
        <td class="num">${g.repaymentScore.toFixed(2)}</td></tr>
      <tr><td colspan="5"><b>5. Updated Record Keeping</b></td></tr>
      ${g.recordRows.map(r=>`<tr><td></td><td>${esc(r.label)}</td><td class="num">${r.allotted}</td>
        <td>${r.auto ? esc(r.status)+' <span class="hint">(auto)</span>' :
          `<select onchange="updateNabardRecord('${r.key}', this.value)">
            <option value="" ${r.earned==null?'selected':''}>— select —</option>
            <option value="1" ${u.recordKeeping[r.key]===1?'selected':''}>Maintained up to date (Full marks)</option>
            <option value="0.5" ${u.recordKeeping[r.key]===0.5?'selected':''}>Maintained, but not up to date (Half marks)</option>
            <option value="0" ${u.recordKeeping[r.key]===0?'selected':''}>Not maintained (No marks)</option>
          </select> <span class="hint">(manual)</span>`}
        </td><td class="num">${r.earned==null?'—':r.earned.toFixed(2)}</td></tr>`).join('')}
      <tr><td></td><td><b>Record Keeping Sub-total</b></td><td class="num"><b>${g.recordTotal}</b></td><td></td><td class="num"><b>${g.recordScore.toFixed(2)}</b></td></tr>
      ${g.ccOps ? `<tr><td colspan="5"><b>6. Operations in Cash Credit/Term Loan A/c and Credit history</b></td></tr>
      <tr><td>a</td><td>Number of transactions in last period (Dr &amp; Cr)</td><td class="num">${g.cfg.ccOps.transactionsMarks}</td>
        <td>${g.ccOps.hasCC ? g.ccOps.txnCount+' transaction(s) on CC facility (auto)' : '<span class="hint">No Cash Credit facility recorded under Bank Loan to SHG</span>'}</td>
        <td class="num">${g.ccOps.txnScore==null?'—':g.ccOps.txnScore}</td></tr>
      <tr><td>b</td><td>Servicing of interest charged in CC A/c</td><td class="num">${g.cfg.ccOps.interestServicingMarks}</td>
        <td>${g.ccOps.auto ? `Auto-computed from this SHG's own CC interest ledger: ₹${rupee(g.ccOps.auto.totalDue)} due, ₹${rupee(g.ccOps.auto.totalPaid)} actually paid this period.<br>` : ''}
        <select onchange="updateNabardCCTier('interestServicing', this.value)">
          <option value="" ${!u.ccTier.interestServicing?'selected':''}>${g.ccOps.auto?'— use auto-computed —':'— select —'}</option>
          <option value="within1" ${u.ccTier.interestServicing==='within1'?'selected':''}>Within 1 month</option>
          <option value="within2" ${u.ccTier.interestServicing==='within2'?'selected':''}>Within 2 months</option>
          <option value="after2" ${u.ccTier.interestServicing==='after2'?'selected':''}>After 2 months</option>
        </select> <span class="hint">${g.ccOps.interestAuto&&g.ccOps.auto?'(auto — override above if the bank statement differs)':'(manual override)'}</span></td>
        <td class="num">${g.ccOps.interestScore==null?'—':g.ccOps.interestScore}</td></tr>
      <tr><td>c</td><td>Occasions of overdrawing in CC A/c (last period)</td><td class="num">${g.cfg.ccOps.overdrawingMarks}</td>
        <td>${g.ccOps.auto ? `Auto-computed: outstanding balance exceeded the sanctioned limit in ${g.ccOps.auto.overdrawnMonths} month(s) this period.<br>` : ''}
        <select onchange="updateNabardCCTier('overdrawing', this.value)">
          <option value="" ${!u.ccTier.overdrawing?'selected':''}>${g.ccOps.auto?'— use auto-computed —':'— select —'}</option>
          <option value="never" ${u.ccTier.overdrawing==='never'?'selected':''}>Never</option>
          <option value="two" ${u.ccTier.overdrawing==='two'?'selected':''}>On 2 occasions</option>
          <option value="more" ${u.ccTier.overdrawing==='more'?'selected':''}>On more than 2 occasions</option>
        </select> <span class="hint">${g.ccOps.overdrawAuto&&g.ccOps.auto?'(auto — override above if the bank statement differs)':'(manual override)'}</span></td>
        <td class="num">${g.ccOps.overdrawScore==null?'—':g.ccOps.overdrawScore}</td></tr>` : ''}
      <tr><td></td><td><b>Total</b></td><td class="num"><b>100</b></td><td></td><td class="num"><b>${g.overall.toFixed(2)}</b></td></tr>
    </tbody></table></div>

    <div class="grid cols3" style="margin-top:10px">
      ${g.grade ? stat('Grade', g.grade) : stat('Grade', 'Pending manual assessment', true)}
      ${stat('Marks Obtained', g.overall.toFixed(2)+' / 100')}
      ${stat('Credit-Linkage Eligible', g.grade==='A'||g.grade==='B' ? 'Yes' : (g.grade?'No':'—'), !(g.grade==='A'||g.grade==='B'))}
    </div>
    ${g.pendingParts.length ? `<div class="msg err" style="margin-top:10px">Grade Pending: ${g.pendingParts.map(esc).join('; ')}.</div>` : ''}
    <p class="hint" style="margin-top:6px">Grade bands: A ≥80, B 70–79, C 60–69, D &lt;60. Only A &amp; B graded SHGs are to be considered for credit linkage, per the proforma.</p>
    <button class="btn" style="margin-top:8px" onclick="saveNabardOfficialGrading()" ${g.pendingParts.length?'disabled title="Resolve the pending items above first"':''}>Save this Assessment to History</button>
  </div>`;

  html += viewNabardGradingGaps(g);

  const hist = (DB.grading.nabardHistory||[]).slice().reverse();
  html += `<div class="card"><h3>NABARD Grading History</h3>`;
  html += hist.length ? tbl(['Saved On','Format','Period','Marks','Grade','Eligible','By'], hist.map(h=>[
    fmtDate(h.savedAt.slice(0,10)), NABARD_FORMATS[h.format].label.replace('Format 1 — ','').replace('Format 2 — ',''),
    fmtDate(h.from)+' to '+fmtDate(h.to), h.overall.toFixed(2), h.grade||'Pending',
    (h.grade==='A'||h.grade==='B')?badge('Yes','green'):badge('No','amber'), esc(h.savedBy||'—')
  ])) : `<div class="empty">No NABARD-format assessments saved yet.</div>`;
  html += `</div>`;
  return html;
}
// Renders the reasons-and-suggestions breakdown for every indicator currently short of full
// marks, plus a straight "what it takes to reach 100%" summary — every number here traces back
// to computeNabardOfficialGrading()'s own figures, never a separate estimate.
function viewNabardGradingGaps(g){
  const gaps = nabardGradingGaps(g);
  let html = `<div class="card"><h3>Where Marks Are Being Lost — Reasons &amp; How To Improve</h3>`;
  if(!gaps.length){
    html += `<div class="msg ok">No shortfall on any indicator — every scoreable line item is already at full marks${g.pendingParts.length?' (aside from the item(s) still pending assessment above)':''}.</div>`;
    return html+`</div>`;
  }
  const quantified = gaps.filter(x=>x.shortfall!=null);
  const unscored = gaps.filter(x=>x.shortfall==null);
  const totalShortfall = Math.round(quantified.reduce((s,x)=>s+x.shortfall,0)*100)/100;
  html += `<div class="msg ${g.pendingParts.length?'err':'info'}">Currently ${g.overall.toFixed(2)} / 100${g.grade?(' (Grade '+g.grade+')'):''}. Closing every gap below would recover ${totalShortfall} mark(s)${unscored.length?(' — plus '+unscored.length+' indicator(s) below that first need something set up before they can be scored at all'):''}, taking this assessment to a full 100/100.</div>`;
  html += tbl(['Indicator','Marks Lost','Reason','How To Improve'], gaps.map(x=>[
    esc(x.label), x.shortfall==null?badge('Not scoreable yet','amber'):rightCell('<b>'+x.shortfall+'</b>'), esc(x.reason), esc(x.suggestion)
  ]));
  html += `<p class="hint" style="margin-top:8px">Ranked by marks lost, largest first, so the top row is where effort recovers the most marks fastest.</p>`;
  html += `</div>`;
  return html;
}
function showGradeRevisions(ym){
  const h = DB.grading.history[ym]; if(!h || !h.revisions) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Grade Revisions — ${esc(ym)}</h3>
    ${tbl(['Date','User','Original Grade','Revised Grade','Original Score','Revised Score','Reason'],
      h.revisions.map(r=>[fmtDate(r.date.slice(0,10)), esc(r.user), r.originalGrade||'Pending', r.revisedGrade||'Pending', r.originalScore.toFixed(1)+'%', r.revisedScore.toFixed(1)+'%', esc(r.reason||'—')]))}`);
}
function gradingAction(key){
  return ({
    meetings:'Ensure meetings are held on the scheduled day and recorded promptly.',
    attendance:'Follow up with members who are frequently absent.',
    savings:'Review members with unpaid monthly savings and remind them.',
    recovery:'Review overdue member loans and the repayment schedule.'
  })[key]||'';
}
// Central save function — used both by the manual "Save Grade" button and by Month-End
// Closing. If a CLOSED month's grade changes materially on re-save, the original and revised
// grade/score are preserved in that month's revision history rather than overwritten silently.
function saveGradeSnapshot(ym, silent){
  const g = computeGrading(ym);
  const existing = DB.grading.history[ym];
  if(existing && DB.closedPeriods.includes(ym)){
    const materialChange = existing.grade!==g.grade || Math.abs(existing.overall-g.overall)>0.5;
    if(materialChange){
      const reason = silent ? 'Recalculated at month-end closing' : (prompt('This month is closed and its grade is changing. Reason for revision:','Data correction')||'');
      const revisions = existing.revisions||[];
      revisions.push({date:nowStamp(), user:DB.settings.currentUserName, originalGrade:existing.grade, revisedGrade:g.grade,
        originalScore:existing.overall, revisedScore:g.overall, reason});
      g.revisions = revisions;
      logAudit('GRADE_REVISION', ym+': '+(existing.grade||'Pending')+' → '+(g.grade||'Pending')+' — '+reason);
    } else {
      g.revisions = existing.revisions||[];
    }
  }
  DB.grading.history[ym]=g;
  if(!silent){
    logAudit('SAVE_GRADE', ym+' grade '+(g.gradePending?'Pending':g.grade)+' saved ('+g.overall.toFixed(1)+'%)');
    flash('ok','Grade for '+ym+' saved to history.'); render();
  }
  return g;
}

/* ============================================================ LOKOS READINESS & EXPORT */
function viewLokos(){
  let html = `<div class="section-title"><h2>LokOS Data Readiness & Export</h2></div>`;
  html += `<div class="msg info">This app does not connect to any LokOS API — no official DAY-NRLM/LokOS API is assumed here. It prepares a validated, correctly formatted export (CSV) that can be submitted through whatever official upload mechanism your SRLM/DAY-NRLM authorises. Field names are configurable below if your state's format differs.</div>`;
  const issues = runDataQuality();
  const red = issues.filter(i=>i.sev==='red').length;
  const status = red>0 ? 'RED — Upload Not Permitted' : (issues.length ? 'AMBER — Correction Recommended' : 'GREEN — Ready for Export');
  const cls = red>0?'red':(issues.length?'amber':'green');
  html += `<div class="card"><span class="dot ${cls}"></span><b>${status}</b></div>`;
  html += `<div class="card"><h3>Validated Export</h3><p class="hint">Runs the Data Quality Check first — critical (red) issues must be acknowledged with an override before export, so invalid data is never exported unknowingly.</p>
    <div class="row">
      <button class="btn secondary" onclick="generateLokOSExport('members')">Export Members</button>
      <button class="btn secondary" onclick="generateLokOSExport('savings')">Export Savings</button>
      <button class="btn secondary" onclick="generateLokOSExport('loans')">Export Loans</button>
      <button class="btn secondary" onclick="generateLokOSExport('transactions')">Export Transactions</button>
      <button class="btn secondary" onclick="generateLokOSExport('cif')">Export CIF</button>
    </div>
  </div>`;
  html += `<div class="card"><h3>Reconciliation vs Local Accounting Records</h3>${tbl(['Item','SHG Accounting Records'],[
    ['Active Members', activeMembers().length],
    ['Total Savings', rupee(activeMembers().reduce((s,m)=>s+memberSavingsBalance(m.id),0))],
    ['Loans Outstanding', rupee(DB.loans.filter(l=>l.status!=='Closed').reduce((s,l)=>s+loanOutstanding(l.id).principal,0))],
    ['CIF Outstanding', rupee(cifOutstanding())]
  ])}<div class="hint" style="margin-top:8px">These figures are the single source of truth — the same numbers that appear in every other module and export.</div></div>`;
  html += `<div class="card"><h3>LokOS Field Mapping</h3><p class="hint">Administrator-configurable: change the LokOS-side field name if your SRLM's format differs. This only relabels export headers — the underlying accounting engine never changes.</p>`;
  Object.keys(DB.lokosMapping).forEach(kind=>{
    html += `<h4 style="margin-top:10px;text-transform:capitalize">${esc(kind)}</h4>${tbl(['Internal Field','LokOS Field Name','Mandatory'],
      DB.lokosMapping[kind].map((f,i)=>[esc(f.internal),
        `<input value="${esc(f.lokos)}" style="width:160px" onchange="updateLokosMapping('${kind}',${i},this.value)">`,
        `<input type="checkbox" ${f.mandatory?'checked':''} disabled>`]))}`;
  });
  html += `</div>`;
  return html;
}
function updateLokosMapping(kind, idx, val){
  if(DB.lokosMapping[kind] && DB.lokosMapping[kind][idx]){ DB.lokosMapping[kind][idx].lokos = val; saveDB(); }
}

/* ============================================================ MICRO CREDIT PLAN (MCP) */
// A Micro Credit Plan is the member-wise credit-need assessment an SHG prepares in its own
// meeting — purpose, priority and proposed amount each member wants to borrow for the ensuing
// period — consolidated into the SHG's total credit demand for bank credit-linkage (and, at a
// VO/CLF, rolled up further). This is a locally structured planning tool following common
// DAY-NRLM MCP practice, not one single fixed government proforma. Existing loan outstanding and
// savings balance are auto-filled from the same central functions used everywhere else in the
// app; only the proposed purpose/activity/amount/priority needs entering by the SHG.
let MCP_UI = null;
function mcpUI(){
  if(!MCP_UI){
    const from = todayStr();
    const toD = new Date(from+'T00:00:00'); toD.setFullYear(toD.getFullYear()+1);
    MCP_UI = { from, to: toD.toISOString().slice(0,10), rows:{} };
  }
  return MCP_UI;
}
function mcpRow(memberId){
  const u = mcpUI();
  if(!u.rows[memberId]) u.rows[memberId] = { activity:'Farm & Allied', purpose:'', amount:0, priority:0, term:24,
    annualIncome:0, annualExpenditure:0, instalment:0 };
  return u.rows[memberId];
}
function updateMcpField(field,val){ mcpUI()[field] = val; render(); }
const MCP_NUMERIC_FIELDS = ['amount','term','priority','annualIncome','annualExpenditure','instalment'];
function updateMcpRow(memberId, field, val){
  const r = mcpRow(memberId);
  r[field] = MCP_NUMERIC_FIELDS.includes(field) ? (parseFloat(val)||0) : val;
  render();
}
const MCP_ACTIVITIES = ['Farm & Allied','Non-Farm/Micro-Enterprise','Consumption/Emergency','Housing','Education','Health','Livestock','Other'];
// Proposed Instalment is what the member expects to pay per month toward this proposed loan; the
// yearly repayment obligation (instalment × 12) is weighed against the activity's own projected
// yearly income and expenditure to give a Surplus/(Deficit) — the standard repayment-capacity
// check behind a Micro Credit Plan, mirroring loan-appraisal practice elsewhere in this app.
function computeMCP(){
  const u = mcpUI();
  const rows = activeMembers().map(m=>{
    const r = mcpRow(m.id);
    const annualIncome = r.annualIncome||0, annualExpenditure = r.annualExpenditure||0, instalment = r.instalment||0;
    const annualInstalment = Math.round(instalment*12*100)/100;
    const surplus = Math.round((annualIncome-annualExpenditure-annualInstalment)*100)/100;
    return { memberId:m.id, name:m.name, gender:m.gender||'Female', relation:m.relation||'W/o', fatherHusband:m.fatherHusband||'', savingsBalance: memberSavingsBalance(m.id),
      activity:r.activity, purpose:r.purpose, priority:r.priority||0, amount:r.amount||0, term:r.term||0,
      annualIncome, annualExpenditure, instalment, annualInstalment, surplus };
  });
  const total = Math.round(rows.reduce((s,r)=>s+r.amount,0)*100)/100;
  const totalAnnualIncome = Math.round(rows.reduce((s,r)=>s+r.annualIncome,0)*100)/100;
  const totalAnnualExpenditure = Math.round(rows.reduce((s,r)=>s+r.annualExpenditure,0)*100)/100;
  const totalSurplus = Math.round(rows.reduce((s,r)=>s+r.surplus,0)*100)/100;
  const corpus = calculateCorpus();
  return { from:u.from, to:u.to, rows, total, totalAnnualIncome, totalAnnualExpenditure, totalSurplus, corpus };
}
function saveMCP(){
  const g = computeMCP();
  if(!g.rows.length){ flash('error','Add at least one member before saving a Micro Credit Plan.'); render(); return; }
  const id = nextId('MCP');
  DB.mcp.history.push({ id, from:g.from, to:g.to, total:g.total, totalAnnualIncome:g.totalAnnualIncome, totalAnnualExpenditure:g.totalAnnualExpenditure, totalSurplus:g.totalSurplus, savedAt: nowStamp(), savedBy: DB.settings.currentUserName,
    rows: g.rows.map(r=>({memberId:r.memberId, name:r.name, activity:r.activity, purpose:r.purpose, priority:r.priority, amount:r.amount, term:r.term, gender:r.gender, relation:r.relation, fatherHusband:r.fatherHusband, savingsBalance:r.savingsBalance,
      annualIncome:r.annualIncome, annualExpenditure:r.annualExpenditure, instalment:r.instalment, annualInstalment:r.annualInstalment, surplus:r.surplus})) });
  saveDB();
  logAudit('MCP_SAVED', 'Micro Credit Plan '+id+' ('+g.from+' to '+g.to+'): total credit demand '+rupee(g.total));
  flash('ok','Micro Credit Plan saved to history.');
  render();
}
function viewMCP(){
  const u = mcpUI();
  const g = computeMCP();
  let html = `<div class="section-title no-print"><h2>Micro Credit Plan (MCP)</h2></div>`;
  html += `<div class="msg info no-print">Member-wise credit requirement identified in the SHG's own meeting — purpose, priority and proposed amount for the ensuing period — consolidated here into the SHG's total credit demand for bank linkage. This is a locally structured planning tool following common DAY-NRLM MCP practice, not one single fixed government proforma; existing loan outstanding and savings balance are auto-filled from your records.</div>`;
  html += `<div class="card no-print"><div class="row">
    <div class="field"><label>Plan Period From</label><input type="date" value="${u.from}" onchange="updateMcpField('from', this.value)"></div>
    <div class="field"><label>Plan Period To</label><input type="date" value="${u.to}" onchange="updateMcpField('to', this.value)"></div>
  </div></div>`;
  html += `<div class="printhead"><h2>${esc(DB.profile.name||'SHG')}</h2><p>Micro Credit Plan — ${fmtDate(g.from)} to ${fmtDate(g.to)}</p></div>`;

  if(!g.rows.length){ html += `<div class="card"><div class="empty">No active members yet.</div></div>`; return html; }

  html += `<div class="card"><div class="tablewrap"><table><thead><tr>
      <th>Member</th><th>M/F</th><th>${'D/o - W/o'}</th><th>Savings Balance</th><th>Activity</th><th>Purpose</th><th>Priority</th><th>Proposed Amount ₹</th><th>Term (months)</th>
      <th>Yearly Income ₹ (Proposed Activity)</th><th>Yearly Expenditure ₹ (Proposed Activity)</th><th>Proposed Instalment ₹/month</th><th>Surplus/(Deficit) ₹/year</th>
    </tr></thead><tbody>
    ${g.rows.map(r=>`<tr>
      <td>${esc(r.name)}</td>
      <td>${r.gender==='Male'?'M':'F'}</td>
      <td>${esc(r.relation||'W/o')} ${esc(r.fatherHusband||'—')}</td>
      <td class="num">${rupee(r.savingsBalance)}</td>
      <td><select class="no-print" onchange="updateMcpRow('${r.memberId}','activity',this.value)">${MCP_ACTIVITIES.map(a=>`<option ${r.activity===a?'selected':''}>${a}</option>`).join('')}</select><span class="print-only">${esc(r.activity)}</span></td>
      <td><input class="no-print" value="${esc(r.purpose)}" style="width:160px" onchange="updateMcpRow('${r.memberId}','purpose',this.value)"><span class="print-only">${esc(r.purpose||'—')}</span></td>
      <td><input class="no-print" type="number" min="0" step="1" value="${r.priority}" style="width:60px" onchange="updateMcpRow('${r.memberId}','priority',this.value)"><span class="print-only">${r.priority}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.amount}" style="width:100px" onchange="updateMcpRow('${r.memberId}','amount',this.value)"><span class="print-only">${rupee(r.amount)}</span></td>
      <td><input class="no-print" type="number" min="0" step="1" value="${r.term}" style="width:70px" onchange="updateMcpRow('${r.memberId}','term',this.value)"><span class="print-only">${r.term}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.annualIncome}" style="width:110px" onchange="updateMcpRow('${r.memberId}','annualIncome',this.value)"><span class="print-only">${rupee(r.annualIncome)}</span></td>
      <td><input class="no-print" type="number" min="0" step="500" value="${r.annualExpenditure}" style="width:110px" onchange="updateMcpRow('${r.memberId}','annualExpenditure',this.value)"><span class="print-only">${rupee(r.annualExpenditure)}</span></td>
      <td><input class="no-print" type="number" min="0" step="100" value="${r.instalment}" style="width:100px" onchange="updateMcpRow('${r.memberId}','instalment',this.value)"><span class="print-only">${rupee(r.instalment)}</span></td>
      <td class="num">${r.surplus<0?badge('('+rupee(Math.abs(r.surplus))+')','red'):rupee(r.surplus)}</td>
    </tr>`).join('')}
    <tr><td colspan="7"><b>Total</b></td><td class="num"><b>${rupee(g.total)}</b></td><td></td><td class="num"><b>${rupee(g.totalAnnualIncome)}</b></td><td class="num"><b>${rupee(g.totalAnnualExpenditure)}</b></td><td></td><td class="num"><b>${g.totalSurplus<0?('('+rupee(Math.abs(g.totalSurplus))+')'):rupee(g.totalSurplus)}</b></td></tr>
    </tbody></table></div>
    <p class="hint no-print" style="margin-top:8px">Surplus/(Deficit) = Yearly Income − Yearly Expenditure − (Proposed Instalment × 12) for that member's proposed activity — a quick repayment-capacity check, same idea as a loan appraisal. A bracketed figure in red is a projected deficit: the proposed instalment may be too high for what the activity is expected to yield, so review the amount/term before finalising.</p>
  </div>`;

  html += `<div class="card"><h3>Reference</h3><div class="grid cols2">
      ${stat('Total Corpus (excl. CIF/borrowings)', rupee(g.corpus.total))}
      ${stat('Total Proposed Credit Demand (this MCP)', rupee(g.total))}
    </div>
    <p class="hint no-print" style="margin-top:8px">Compare this demand against the SHG's dose-wise indicative bank eligibility on Bank Loan Application — <a style="cursor:pointer" onclick="go('bankapp')">open Bank Loan Application →</a></p>
  </div>`;

  html += `<div class="card no-print"><button class="btn" onclick="saveMCP()">Save this Micro Credit Plan to History</button> <button class="btn secondary" onclick="window.print()">🖨 Print</button></div>`;

  const hist = (DB.mcp.history||[]).slice().reverse();
  html += `<div class="card no-print"><h3>Micro Credit Plan History</h3>`;
  html += hist.length ? tbl(['Saved On','Period','Members Covered','Total Demand',''], hist.map(h=>[fmtDate((h.savedAt||'').slice(0,10)), fmtDate(h.from)+' to '+fmtDate(h.to), h.rows.length, rupee(h.total),
    `<a style="cursor:pointer" onclick="viewMCPHistoryEntry('${h.id}')">View</a>`])) : `<div class="empty">No Micro Credit Plan saved yet.</div>`;
  html += `</div>`;
  return html;
}
function viewMCPHistoryEntry(id){
  const h = DB.mcp.history.find(x=>x.id===id);
  if(!h) return;
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>Micro Credit Plan — ${fmtDate(h.from)} to ${fmtDate(h.to)}</h3>
    <p class="hint">Saved ${fmtDate((h.savedAt||'').slice(0,10))} by ${esc(h.savedBy||'—')}</p>
    ${tbl(['Member','M/F','D/o - W/o','Activity','Purpose','Priority','Amount','Term (months)','Yearly Income','Yearly Expenditure','Instalment/month','Surplus/(Deficit)/yr'],
      h.rows.map(r=>[esc(r.name), (r.gender==='Male'?'M':'F'), esc((r.relation||'W/o')+' '+(r.fatherHusband||'—')), esc(r.activity), esc(r.purpose||'—'), r.priority, rightCell(rupee(r.amount)), r.term,
        rightCell(rupee(r.annualIncome||0)), rightCell(rupee(r.annualExpenditure||0)), rightCell(rupee(r.instalment||0)),
        rightCell((r.surplus||0)<0?('('+rupee(Math.abs(r.surplus))+')'):rupee(r.surplus||0))]))}
    <p style="margin-top:8px"><b>Total Credit Demand: ${rupee(h.total)}</b>${h.totalSurplus!=null?(' · Total Surplus/(Deficit): '+((h.totalSurplus<0)?('('+rupee(Math.abs(h.totalSurplus))+')'):rupee(h.totalSurplus))):''}</p>`);
}

/* ============================================================ BANK LOAN APPLICATION (CCL / Term Loan) */
// Drafts a bank loan application for progressive SHG-Bank credit linkage ("doses"). The
// eligible-amount formula (corpus × a configurable multiple, subject to a floor) is a locally
// editable default reflecting common DAY-NRLM SHG-Bank Linkage practice — it is NOT an
// official RBI/NABARD figure fixed in this app. The generated letter is always a DRAFT for the
// SHG's own review; it must be checked against the bank's and SRLM's current requirements
// before signature and submission.
function calculateDoseEligibility(dose, corpusTotal){
  const cfg = DB.loanDoseEligibility.find(d=>d.dose===dose) || DB.loanDoseEligibility[DB.loanDoseEligibility.length-1];
  const byMultiple = cfg.multiplier>0 ? Math.round(corpusTotal*cfg.multiplier) : 0;
  const eligible = Math.max(cfg.minAmount, byMultiple);
  return { cfg, byMultiple, eligible: Math.ceil(eligible/1000)*1000 };
}
function viewBankLoanApplication(){
  const corpus = calculateCorpus();
  let html = `<div class="section-title"><h2>Bank Loan Application (CCL / Term Loan)</h2></div>`;
  html += `<div class="msg info">This drafts a loan application letter for progressive SHG-Bank credit linkage. The dose-wise eligibility multiples below are a <b>configurable local default</b> reflecting common DAY-NRLM SHG-Bank Linkage practice — not an official RBI/NABARD figure fixed by this app. Verify current norms with your bank and SRLM, and adjust the table below if needed.</div>`;
  {
    const mcpLatest = (DB.mcp.history||[]).slice().reverse()[0];
    if(mcpLatest){
      html += `<div class="card"><h3>Latest Micro Credit Plan</h3><div class="grid cols3">
        ${stat('Period', fmtDate(mcpLatest.from)+' to '+fmtDate(mcpLatest.to))}
        ${stat('Members Covered', mcpLatest.rows.length)}
        ${stat('Total Credit Demand', rupee(mcpLatest.total))}
      </div><p class="hint" style="margin-top:6px"><a style="cursor:pointer" onclick="go('mcp')">Open Micro Credit Plan →</a></p></div>`;
    } else {
      html += `<div class="msg info">No Micro Credit Plan saved yet. <a style="cursor:pointer" onclick="go('mcp')">Prepare one</a> to consolidate member-wise credit needs before applying.</div>`;
    }
  }
  html += `<div class="card"><h3>Current Corpus</h3><div class="grid cols4">
    ${stat('Member Savings', rupee(corpus.savings))}
    ${stat('Capital Fund', rupee(corpus.capitalFund))}
    ${stat('Revolving Fund', rupee(corpus.revolvingFund))}
    ${stat('Total Corpus (excl. CIF/borrowings)', rupee(corpus.total))}
  </div>
  <p class="hint" style="margin-top:6px">CIF (${rupee(corpus.cif)}) is a borrowed fund and is excluded from Corpus here — see the dedicated Corpus screen for the full breakdown and the Total Assets − Borrowings cross-check.</p>
  </div>`;
  html += `<div class="card"><h3>Dose-wise Eligibility (Configurable)</h3>${tbl(['Dose','Label','Multiple of Corpus','Minimum Amount','Indicative Eligible Amount'],
    DB.loanDoseEligibility.map((d,i)=>{
      const calc = calculateDoseEligibility(d.dose, corpus.total);
      return [d.dose, `<input value="${esc(d.label)}" style="width:160px" onchange="updateDoseEligibility(${i},'label',this.value)">`,
        `<input type="number" min="0" step="0.5" value="${d.multiplier}" style="width:70px" onchange="updateDoseEligibility(${i},'multiplier',this.value)">×`,
        `<input type="number" min="0" step="1000" value="${d.minAmount}" style="width:100px" onchange="updateDoseEligibility(${i},'minAmount',this.value)">`,
        rightCell('<b>'+rupee(calc.eligible)+'</b>')];
    }))}
  </div>`;

  html += `<div class="card"><h3>Draft Application</h3>
  <form onsubmit="return generateLoanApplication(event)">
    <div class="row">
      <div class="field"><label>Facility Type *</label><select name="loanType"><option value="CCL">Cash Credit Limit (CCL)</option><option value="Term Loan">Term Loan</option></select></div>
      <div class="field"><label>Dose / Cycle *</label><select name="dose" onchange="updateEligiblePreview(this.value)">${DB.loanDoseEligibility.map(d=>`<option value="${d.dose}">${esc(d.label)}</option>`).join('')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Eligible Amount (indicative) ₹</label><div class="num" id="eligiblePreview" style="padding-top:8px;font-weight:600">${rupee(calculateDoseEligibility(DB.loanDoseEligibility[0].dose, corpus.total).eligible)}</div></div>
      <div class="field"><label>Amount Applied For ₹ *</label><input type="number" min="1" step="1000" name="requestedAmount" value="${calculateDoseEligibility(DB.loanDoseEligibility[0].dose, corpus.total).eligible}" required></div>
      <div class="field"><label>Proposed Repayment Period (months, for Term Loan)</label><input type="number" min="1" step="1" name="repaymentPeriod" value="36"></div>
    </div>
    <div class="field"><label>Purpose / Micro Credit Plan Summary *</label><textarea name="purpose" rows="3" required placeholder="e.g. On-lending to members for agriculture inputs, petty business working capital, and livelihood activities as per the SHG's Micro Credit Plan"></textarea></div>
    <div class="row">
      <div class="field"><label>Bank Account</label><select name="bankAccount">${(DB.profile.banks||[]).length ? DB.profile.banks.map(b=>`<option value="${esc(b.bank+' - '+b.branch+' - '+b.accno)}">${esc(b.bank)} — ${esc(b.branch)} — ${esc(b.accno)}</option>`).join('') : `<option value="">— add a bank account in SHG Profile first —</option>`}</select></div>
      <div class="field"><label>Application Date</label><input type="date" name="appDate" value="${todayStr()}"></div>
    </div>
    <button class="btn" type="submit">Generate Draft Application</button>
  </form></div>`;
  if(window.__loanAppText){
    html += `<div class="card"><h3>Draft Letter</h3>
      <textarea readonly style="width:100%;height:420px;font-family:var(--mono);font-size:12.5px">${esc(window.__loanAppText)}</textarea>
      <div class="row" style="margin-top:8px">
        <button class="btn secondary" onclick="shareLoanApplication()">Share</button>
        <button class="btn secondary" onclick="downloadLoanApplication()">Download (.txt)</button>
      </div>
      <p class="hint" style="margin-top:6px">This is a DRAFT for the SHG's internal review — check wording, enclosures and current bank/SRLM requirements before printing, signing and submitting.</p>
    </div>`;
  }
  return html;
}
function updateDoseEligibility(idx, field, val){
  const d = DB.loanDoseEligibility[idx]; if(!d) return;
  d[field] = (field==='label') ? val : (parseFloat(val)||0);
  saveDB(); render();
}
function updateEligiblePreview(doseVal){
  const corpus = calculateCorpus();
  const calc = calculateDoseEligibility(parseInt(doseVal), corpus.total);
  const el = document.getElementById('eligiblePreview');
  if(el) el.textContent = rupee(calc.eligible);
  const amtEl = document.querySelector('[name="requestedAmount"]');
  if(amtEl) amtEl.value = calc.eligible;
}
function generateLoanApplication(ev){
  ev.preventDefault(); const f = new FormData(ev.target);
  try{
    const loanType = f.get('loanType'), doseNum = parseInt(f.get('dose')), requestedAmount = parseFloat(f.get('requestedAmount'))||0;
    const repaymentPeriod = parseInt(f.get('repaymentPeriod'))||36, purpose = (f.get('purpose')||'').trim();
    const bankAccount = f.get('bankAccount')||'', appDate = f.get('appDate')||todayStr();
    if(requestedAmount<=0) throw new Error('Enter the amount applied for.');
    if(!purpose) throw new Error('Enter the purpose / Micro Credit Plan summary.');
    const corpus = calculateCorpus();
    const calc = calculateDoseEligibility(doseNum, corpus.total);
    const p = DB.profile;
    const activeCount = activeMembers().length;
    const activeLoans = DB.loans.filter(l=>l.status!=='Closed');
    const totalInternalLoaned = DB.loans.reduce((s,l)=>s+l.principal,0);
    const ym = monthKey(todayStr());
    const grade = computeGrading(ym);

    const lines = [];
    lines.push('DRAFT — FOR SHG INTERNAL REVIEW BEFORE SUBMISSION');
    lines.push('(Verify current eligibility norms, required enclosures and format with your bank branch and SRLM.)');
    lines.push('');
    lines.push(fmtDate(appDate));
    lines.push('');
    lines.push('To,');
    lines.push('The Branch Manager,');
    lines.push(bankAccount ? bankAccount.replace(/ - /g,'\n') : (p.banks[0] ? (p.banks[0].bank+'\n'+p.banks[0].branch) : '[Bank Name and Branch]'));
    lines.push('');
    lines.push('Subject: Application for Sanction of '+(loanType==='CCL'?'Cash Credit Limit (CCL)':'Term Loan')+' — '+calc.cfg.label+' — '+(p.name||'[SHG Name]')+(p.shgId?(' (SHG ID: '+p.shgId+')'):''));
    lines.push('');
    lines.push('Respected Sir/Madam,');
    lines.push('');
    lines.push('We, the office bearers of '+(p.name||'[SHG Name]')+', a Self Help Group formed on '+(p.formationDate?fmtDate(p.formationDate):'[formation date]')+' and functioning at '+[p.village,p.gp,p.block,p.district,p.state].filter(Boolean).join(', ')+(p.voClf?(' under '+p.voClf):'')+', respectfully submit this application for sanction of the above facility.');
    lines.push('');
    lines.push('1. GROUP PROFILE');
    lines.push('   SHG Name: '+(p.name||'—')+'   SHG ID: '+(p.shgId||'—'));
    lines.push('   Total Members: '+DB.members.length+'   Active Members: '+activeCount);
    lines.push('   Meeting Frequency: '+(p.meetingFrequency||'—')+'   Meetings Held (recorded): '+DB.meetings.length);
    lines.push('   Savings Bank Account: '+(p.banks[0] ? (p.banks[0].bank+', '+p.banks[0].branch+', A/c '+p.banks[0].accno+(p.banks[0].ifsc?(', IFSC '+p.banks[0].ifsc):'')) : '—'));
    lines.push('');
    lines.push('2. SAVINGS & CORPUS (as on '+fmtDate(todayStr())+')');
    lines.push('   Member Savings: '+rupee(corpus.savings));
    lines.push('   Capital Fund / General Fund: '+rupee(corpus.capitalFund));
    lines.push('   Community Investment Fund (CIF): '+rupee(corpus.cif));
    lines.push('   Total Corpus: '+rupee(corpus.total));
    lines.push('');
    lines.push('3. INTERNAL LENDING & FINANCIAL DISCIPLINE');
    lines.push('   Active Internal Loans: '+activeLoans.length+'   Cumulative Internal Loans Disbursed: '+rupee(totalInternalLoaned));
    lines.push('   Current Month Performance (configurable local indicators, not an official grade unless so configured):');
    grade.indicators.forEach(i=>lines.push('     - '+i.label+': '+i.value.toFixed(1)+'%'));
    lines.push('     - Data Quality Status: '+(grade.dqStatus==='green'?'Green (no issues)':(grade.dqStatus==='amber'?'Amber (minor issues)':'Red (critical issues — resolve before submission)')));
    lines.push('');
    lines.push('4. FACILITY REQUESTED');
    lines.push('   Type: '+(loanType==='CCL'?'Cash Credit Limit (CCL)':'Term Loan'));
    lines.push('   Dose / Cycle: '+calc.cfg.label);
    lines.push('   Indicative Eligibility (per locally configured norm — '+calc.cfg.multiplier+'x corpus, subject to a floor of '+rupee(calc.cfg.minAmount)+'): '+rupee(calc.eligible));
    lines.push('   Amount Applied For: '+rupee(requestedAmount));
    if(loanType==='Term Loan') lines.push('   Proposed Repayment Period: '+repaymentPeriod+' months');
    lines.push('   Purpose / Micro Credit Plan Summary: '+purpose);
    lines.push('');
    lines.push('5. UNDERTAKING');
    lines.push('   We undertake to utilise the sanctioned amount strictly as per the Micro Credit Plan stated above, maintain proper');
    lines.push('   books of account, repay the facility as per the terms agreed with the bank, and make our records available for');
    lines.push('   inspection by the bank, NRLM/SRLM officials, or auditors as required.');
    lines.push('');
    lines.push('6. ENCLOSURES (typical — confirm the current list with your branch)');
    lines.push('   (1) Certified copy of General Body Resolution authorising this loan application');
    lines.push('   (2) Updated Savings & Loan passbook / bank statement');
    lines.push('   (3) Copy of latest Meeting Minutes');
    lines.push('   (4) Micro Credit Plan / Business Plan');
    lines.push('   (5) KYC documents of office bearers');
    lines.push('   (6) Latest Balance Sheet and Income & Expenditure Account (see Financial Statements)');
    lines.push('');
    lines.push('We request you to kindly consider and sanction the above facility at the earliest.');
    lines.push('');
    lines.push('Thanking you,');
    lines.push('Yours faithfully,');
    lines.push('');
    lines.push('_____________________          _____________________          _____________________');
    lines.push((p.president||'President')+'                    '+(p.secretary||'Secretary')+'                    '+(p.treasurer||'Treasurer'));
    lines.push('President                              Secretary                              Treasurer/Bookkeeper');

    window.__loanAppText = lines.join('\n');
    logAudit('LOAN_APPLICATION_DRAFTED', loanType+' — '+calc.cfg.label+' — requested '+rupee(requestedAmount));
    flash('ok','Draft application generated below.');
    render();
  }catch(e){ flash('error', e.message); render(); }
  return false;
}
function shareLoanApplication(){
  shareText((DB.profile.name||'SHG')+' — Bank Loan Application (Draft)', window.__loanAppText||'Not generated yet.');
}
function downloadLoanApplication(){
  downloadFile('loan_application_draft_'+todayStr()+'.txt', window.__loanAppText||'', 'text/plain');
}

function toCSV(headers, rows){
  const esc2 = v => '"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  return headers.map(esc2).join(',')+'\n'+rows.map(r=>r.map(esc2).join(',')).join('\n');
}
function downloadFile(name, content, mime){
  const blob = new Blob([content], {type:mime||'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
/* ---------------- Share ----------------
   Uses the device's native share sheet (WhatsApp, email, SMS, etc.) where available, so a
   report can go straight to a bank official, SRLM staff, or another Vitta Sakhi without first
   saving and re-attaching a file. Falls back gracefully where the browser doesn't support it. */
function shareText(title, text){
  if(typeof navigator!=='undefined' && navigator.share){
    navigator.share({title, text}).catch(()=>{}); // user cancelling the share sheet is not an error
    return;
  }
  if(typeof navigator!=='undefined' && navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(()=>{ flash('ok','Copied to clipboard — paste it into WhatsApp, email or SMS to share.'); render(); })
      .catch(()=>{ shareTextFallback(title,text); });
    return;
  }
  shareTextFallback(title,text);
}
function shareTextFallback(title,text){
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>${esc(title)}</h3>
    <textarea readonly style="width:100%;height:260px;font-family:var(--mono);font-size:12.5px">${esc(text)}</textarea>
    <p class="hint" style="margin-top:6px">Select all and copy to share manually — this device/browser doesn't support one-tap sharing.</p>`);
}
function shareFile(filename, content, mime, title){
  try{
    if(typeof navigator!=='undefined' && navigator.canShare && typeof File!=='undefined'){
      const file = new File([content], filename, {type:mime||'text/plain'});
      if(navigator.canShare({files:[file]})){
        navigator.share({title:title||filename, files:[file]}).catch(()=>{});
        return;
      }
    }
  }catch(e){}
  downloadFile(filename, content, mime); // fallback: this device can't share a file directly, so save it instead
}
// WhatsApp click-to-chat and mailto: links — the only two dispatch mechanisms a backend-less,
// offline single-file app can use. Both open the member's own WhatsApp/email app with the message
// already filled in; ONE tap there is still needed to actually hit Send — there is no way for a
// page with no server to silently deliver a message to someone else's phone/inbox on its own.
// Indian mobile numbers are assumed 10 digits and given the +91 country code unless already
// prefixed with a country code (11+ digits).
function waLink(mobile, text){
  const digits = String(mobile||'').replace(/\D/g,'');
  if(!digits) return '';
  const withCountry = digits.length===10 ? '91'+digits : digits;
  return 'https://wa.me/'+withCountry+'?text='+encodeURIComponent(text);
}
function mailtoLink(email, subject, body){
  if(!email) return '';
  return 'mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
/* ============================================================ MONTHLY STATEMENTS (bulk Savings+Loan statements to every member) */
// Generates every active member's combined Savings+Loan statement in one go and gives a ready
// WhatsApp/Email link for each — the closest a client-only, offline app can get to "one click,
// send to all members": everything is prepared in a single click, but WhatsApp and email both
// require the SHG's own animator to tap Send once per member/channel from their own device/account
// (there is no bulk-messaging API available without a server, a paid WhatsApp Business account,
// and every member's prior opt-in — none of which exist here). A monthly reminder banner (see
// viewDashboard) nudges the animator to come back and do this on/after the 1st of each month.
/* ============================================================ MONTHLY MEMBER STATEMENTS
   Month-wise Savings & Loan Statement — printable SHG record.
   STRICT RULE: this section is a PRESENTATION and RECORD-KEEPING layer only. It never posts,
   alters or re-computes any accounting figure with its own formula. Every number is read from the
   same engine the Cash Book, Loan Register, Trial Balance and Financial Statements use:
   accountBalance()/ledgerMovement() with upToDate/fromDate/memberId/loanId filters,
   memberSavingsBalance(), loanOutstandingAsOf(), generateLoanSchedule(), memberDueInfos(),
   calculateCorpus(), generateTrialBalance()/allLedgerCodes(), computeBankRecon(), runDataQuality().
   A statement is generated strictly AS AT the selected period end (opening = balance at the day
   before the period starts), never from today's balances, so a closed month can be reproduced
   later even after newer transactions are entered. */
const MST_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function mstR2(x){ return Math.round((x||0)*100)/100; }
function mstDayBefore(d){ const dt=new Date(d+'T00:00:00Z'); dt.setUTCDate(dt.getUTCDate()-1); return dt.toISOString().slice(0,10); }
function mstMonthBounds(ym){ const [y,m]=ym.split('-').map(Number); const last=new Date(Date.UTC(y,m,0)).getUTCDate(); return {from:ym+'-01', to:ym+'-'+String(last).padStart(2,'0')}; }
function mstPrevMonthKey(d){ const [y,m]=d.slice(0,7).split('-').map(Number); return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7); }
function mstMonthLabel(ym){ const [y,m]=ym.split('-').map(Number); return MST_MONTHS[m-1]+' '+y; }
function mstPeriodLabel(from,to){ const b=mstMonthBounds(from.slice(0,7)); return (from===b.from && to===b.to) ? mstMonthLabel(from.slice(0,7)) : fmtDate(from)+' – '+fmtDate(to); }
function mstValidDate(d){ return /^\d{4}-\d{2}-\d{2}$/.test(d||'') && !isNaN(new Date(d+'T00:00:00Z').getTime()); }
function mstFYLabel(from){ const y=fyStartYearOf(from); return 'FY '+y+'-'+String(y+1).slice(2); }
// Completed months (before the current month) that have transactions, plus the previous month itself.
function mstSelectableMonths(){
  const cur = monthKey(todayStr());
  const set = new Set(DB.transactions.map(t=>t.date&&t.date.slice(0,7)).filter(Boolean));
  set.add(mstPrevMonthKey(todayStr()));
  return Array.from(set).filter(ym=>ym<cur).sort().reverse();
}
function mstUI(){
  if(!window.__mstUI){ const ym = mstPrevMonthKey(todayStr()); const b = mstMonthBounds(ym); window.__mstUI = {ym, from:b.from, to:b.to, fy:String(fyStartYearOf(b.from))}; }
  return window.__mstUI;
}
function mstSetMonth(ym){ const u=mstUI(); const b=mstMonthBounds(ym); u.ym=ym; u.from=b.from; u.to=b.to; u.fy=String(fyStartYearOf(b.from)); render(); }
function mstSetFY(fy){ const u=mstUI(); u.fy=fy; const months=mstSelectableMonths().filter(ym=>String(fyStartYearOf(mstMonthBounds(ym).from))===fy); if(months.length) mstSetMonth(months[0]); else render(); }
function mstSetDate(field,val){ const u=mstUI(); u[field]=val; u.ym=''; render(); }
function mstOpenFor(ym){ mstSetMonthSilent(ym); go('monthlystatements'); }
function mstSetMonthSilent(ym){ const u=mstUI(); const b=mstMonthBounds(ym); u.ym=ym; u.from=b.from; u.to=b.to; u.fy=String(fyStartYearOf(b.from)); }

/* ---- classification helpers (read-only views of ledger lines) ---- */
function mstIsRev(t){ return t.type==='Reversal' || !!t.reversalOf; }
function mstSavingsKind(t){ if(mstIsRev(t) || t.type==='Opening Savings') return 'adj'; return t.credit==='MEMBER_SAVINGS' ? 'dep' : 'wd'; }
function mstSavingsMovement(txns){
  let dep=0, wd=0, adj=0;
  txns.forEach(t=>{
    if(t.credit!=='MEMBER_SAVINGS' && t.debit!=='MEMBER_SAVINGS') return;
    const k = mstSavingsKind(t);
    if(k==='dep') dep+=t.amount; else if(k==='wd') wd+=t.amount; else adj += (t.credit==='MEMBER_SAVINGS' ? t.amount : -t.amount);
  });
  return {dep:mstR2(dep), wd:mstR2(wd), adj:mstR2(adj)};
}

/* ---- per-member statement data ---- */
function mstMemberData(memberId, from, to){
  const m = DB.members.find(x=>x.id===memberId); if(!m) return null;
  const d0 = mstDayBefore(from);
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const mine = pt.filter(t=>t.memberId===memberId);
  const sOpen = memberSavingsBalance(memberId, d0), sClose = memberSavingsBalance(memberId, to);
  const sm = mstSavingsMovement(mine);
  const savings = {open:sOpen, dep:sm.dep, wd:sm.wd, adj:sm.adj, close:sClose, diff:mstR2(sOpen+sm.dep-sm.wd+sm.adj-sClose)};
  const openInfos = memberDueInfos(memberId, d0), closeInfos = memberDueInfos(memberId, to);
  const myLoans = DB.loans.filter(l=>l.memberId===memberId);
  const myLoanIds = new Set(myLoans.map(l=>l.id));
  const loans = myLoans.map(loan=>{
    const disbDate = loan.disbursementDate || loan.sanctionDate || '';
    if(!disbDate || disbDate>to) return null;
    const oP = loanOutstandingAsOf(loan.id, d0), cP = loanOutstandingAsOf(loan.id, to);
    const lt = pt.filter(t=>t.loanId===loan.id);
    if(oP<=0.5 && cP<=0.5 && !lt.length) return null;
    let disb=0, rep=0, padj=0, intPaid=0, intRev=0;
    lt.forEach(t=>{
      const rev = mstIsRev(t);
      if(t.debit==='MEMBER_LOANS'){ if(rev) padj += t.amount; else disb += t.amount; }
      if(t.credit==='MEMBER_LOANS'){ if(rev) padj -= t.amount; else rep += t.amount; }
      if(t.credit==='INTEREST_INCOME' && !rev) intPaid += t.amount;
      if(t.debit==='INTEREST_INCOME') intRev += t.amount;
    });
    const oi = openInfos.find(i=>i.loan.id===loan.id), ci = closeInfos.find(i=>i.loan.id===loan.id);
    const sch = generateLoanSchedule(loan.id, to);
    const dueRows = sch.filter(s=>s.dueDate>=from && s.dueDate<=to);
    const instPrin = mstR2(dueRows.reduce((s,r)=>s+r.principalDue,0)), instInt = mstR2(dueRows.reduce((s,r)=>s+r.interestDue,0));
    const openIntDue = oi ? oi.totalInterestDue : 0, closeIntDue = ci ? ci.totalInterestDue : 0;
    const openPrinOver = oi ? oi.totalPrincipalDue : 0, closePrinOver = ci ? ci.totalPrincipalDue : 0;
    const intAdj = mstR2(closeIntDue - (openIntDue + instInt - (intPaid - intRev)));
    const next = sch.find(s=>s.status!=='Paid' && s.dueDate>to);
    return {
      loan, status: cP<=0.5 ? (oP>0.5 ? 'Closed during period' : 'Closed') : (loan.status||'Active'),
      prin:{open:oP, disb:mstR2(disb), rep:mstR2(rep), adj:mstR2(padj), close:cP, diff:mstR2(oP+disb-rep+padj-cP)},
      int:{open:openIntDue, accrued:instInt, paid:mstR2(intPaid), reversed:mstR2(intRev), adj:intAdj, close:closeIntDue},
      inst:{count:dueRows.length, prin:instPrin, int:instInt, total:mstR2(instPrin+instInt), paidPrin:mstR2(rep), paidInt:mstR2(intPaid),
            arrearsBF: oi ? oi.totalDue : 0, closeOverdue: ci ? ci.totalDue : 0, closeOverduePrin: closePrinOver, closeOverdueInt: closeIntDue, openOverduePrin: openPrinOver, next: next ? next.dueDate : ''}
    };
  }).filter(Boolean);
  // transaction details (everything the ledger holds for this member or her loans in the period)
  const det = pt.filter(t=>t.memberId===memberId || (t.loanId && myLoanIds.has(t.loanId)));
  let sb = sOpen, lb = mstR2(Array.from(myLoanIds).reduce((s,id)=>s+accountBalance('MEMBER_LOANS',{loanId:id, upToDate:d0}),0));
  const lOpenTotal = lb;
  const incomeAcc = ['FINE_INCOME','OTHER_INCOME','DONATION_INCOME'];
  const rows = det.map(t=>{
    const sav = (t.credit==='MEMBER_SAVINGS'?t.amount:0) - (t.debit==='MEMBER_SAVINGS'?t.amount:0);
    const prin = (t.debit==='MEMBER_LOANS'?t.amount:0) - (t.credit==='MEMBER_LOANS'?t.amount:0);
    const int = (t.credit==='INTEREST_INCOME'?t.amount:0) - (t.debit==='INTEREST_INCOME'?t.amount:0);
    let other = (incomeAcc.includes(t.credit)?t.amount:0) - (incomeAcc.includes(t.debit)?t.amount:0);
    if(!sav && !prin && !int && !other) other = t.amount;
    if(t.memberId===memberId) sb = mstR2(sb+sav);
    lb = mstR2(lb+prin);
    const tag = t.reversed ? ' [reversed]' : (t.reversalOf ? ' [reversal]' : '');
    return {date:t.date, voucher:t.voucherNo, particulars:(t.type||'')+(t.loanId?(' ('+t.loanId+')'):'')+(t.narration?(' — '+t.narration):'')+tag, sav:mstR2(sav), prin:mstR2(prin), int:mstR2(int), other:mstR2(other), savBal:sb, loanBal:lb};
  });
  const loansCloseTotal = mstR2(Array.from(myLoanIds).reduce((s,id)=>s+accountBalance('MEMBER_LOANS',{loanId:id, upToDate:to}),0));
  const intDueTotal = mstR2(closeInfos.reduce((s,i)=>s+i.totalInterestDue,0));
  const position = {savings:sClose, loanPrincipal:loansCloseTotal, interestDue:intDueTotal, payableToShg:mstR2(loansCloseTotal+intDueTotal)};
  position.derivedNet = mstR2(position.savings - position.payableToShg);
  const checks = {savingsDiff:savings.diff, loanDiffs:loans.map(l=>l.prin.diff),
    runningSavingsDiff:mstR2(sb - sClose), runningLoanDiff:mstR2(lb - loansCloseTotal),
    loanSectionVsLedger: mstR2(loans.reduce((s,l)=>s+l.prin.close,0) - loansCloseTotal)};
  checks.ok = Math.abs(checks.savingsDiff)<0.5 && checks.loanDiffs.every(d=>Math.abs(d)<0.5) && Math.abs(checks.runningSavingsDiff)<0.5 && Math.abs(checks.runningLoanDiff)<0.5 && Math.abs(checks.loanSectionVsLedger)<0.5;
  return {member:m, from, to, d0, savings, loans, rows, loanOpenTotal:lOpenTotal, position, checks, hadActivity: det.length>0};
}

/* ---- consolidated SHG data ---- */
function mstTrialBalanceAsOf(date){
  let dr=0, cr=0;
  allLedgerCodes().forEach(c=>{
    const bal = accountBalance(c,{upToDate:date}); const type = accountType(c);
    const normalDebit = (type==='asset'||type==='expense');
    const d = normalDebit ? Math.max(bal,0) : Math.max(-bal,0), k = normalDebit ? Math.max(-bal,0) : Math.max(bal,0);
    dr+=d; cr+=k;
  });
  return {dr:mstR2(dr), cr:mstR2(cr), diff:mstR2(dr-cr)};
}
function mstReceiptsPayments(from, to){
  const d0 = mstDayBefore(from);
  const cols = ['CASH','BANK'].concat(hasLegacyUPIData() ? ['UPI'] : []);
  const FUND = ['CASH','BANK','UPI'];
  const RK = ['sav','loanPrin','interest','cifrf','bankDraw','capital','otherRec'];
  const PK = ['disb','wd','bankRepay','bankInt','cifrfRepay','expenses','bankCharges','capitalPay','otherPay'];
  const mk = ()=>{ const o={}; cols.forEach(c=>o[c]=0); return o; };
  const rec = {}, pay = {}; RK.forEach(k=>rec[k]=mk()); PK.forEach(k=>pay[k]=mk());
  const contraIn = mk(), contraOut = mk();
  DB.transactions.filter(t=>t.date>=from && t.date<=to).forEach(t=>{
    const dIsF = FUND.includes(t.debit), cIsF = FUND.includes(t.credit);
    if(dIsF && cIsF){ if(cols.includes(t.debit)) contraIn[t.debit]+=t.amount; if(cols.includes(t.credit)) contraOut[t.credit]+=t.amount; return; }
    if(dIsF && cols.includes(t.debit)){
      const o = t.credit; let k='otherRec';
      if(o==='MEMBER_SAVINGS') k='sav'; else if(o==='MEMBER_LOANS') k='loanPrin'; else if(o==='INTEREST_INCOME') k='interest';
      else if(o==='CIF'||o==='REVOLVING_FUND') k='cifrf'; else if(o==='BANK_TL'||o==='BANK_CC') k='bankDraw'; else if(o==='SHG_FUND') k='capital';
      rec[k][t.debit]+=t.amount;
    } else if(cIsF && cols.includes(t.credit)){
      const o = t.debit; let k='otherPay';
      if(o==='MEMBER_LOANS') k='disb'; else if(o==='MEMBER_SAVINGS') k='wd'; else if(o==='BANK_TL'||o==='BANK_CC') k='bankRepay';
      else if(o==='INTEREST_EXPENSE') k='bankInt'; else if(o==='CIF'||o==='REVOLVING_FUND') k='cifrfRepay';
      else if(o==='EXP_Bank Charges') k='bankCharges'; else if(o.startsWith('EXP_')) k='expenses'; else if(o==='SHG_FUND') k='capitalPay';
      pay[k][t.credit]+=t.amount;
    }
  });
  const open = {}, close = {}, bookClose = {}, totRec = mk(), totPay = mk();
  cols.forEach(c=>{
    open[c] = accountBalance(c,{upToDate:d0}); bookClose[c] = accountBalance(c,{upToDate:to});
    RK.forEach(k=>{ rec[k][c]=mstR2(rec[k][c]); totRec[c]+=rec[k][c]; });
    PK.forEach(k=>{ pay[k][c]=mstR2(pay[k][c]); totPay[c]+=pay[k][c]; });
    contraIn[c]=mstR2(contraIn[c]); contraOut[c]=mstR2(contraOut[c]);
    close[c] = mstR2(open[c] + totRec[c] - totPay[c] + contraIn[c] - contraOut[c]);
    totRec[c]=mstR2(totRec[c]); totPay[c]=mstR2(totPay[c]);
  });
  const diff = {}; cols.forEach(c=>diff[c]=mstR2(close[c]-bookClose[c]));
  return {cols, rec, pay, contraIn, contraOut, open, close, bookClose, totRec, totPay, diff, ok: cols.every(c=>Math.abs(diff[c])<0.5)};
}
function mstConsolidatedData(from, to){
  const d0 = mstDayBefore(from);
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const sm = mstSavingsMovement(pt);
  const savings = {open:accountBalance('MEMBER_SAVINGS',{upToDate:d0}), dep:sm.dep, wd:sm.wd, adj:sm.adj, close:accountBalance('MEMBER_SAVINGS',{upToDate:to})};
  savings.diff = mstR2(savings.open+savings.dep-savings.wd+savings.adj-savings.close);
  let disb=0, rep=0, padj=0, intRecd=0, intRev=0;
  pt.forEach(t=>{
    const rev = mstIsRev(t);
    if(t.debit==='MEMBER_LOANS'){ if(rev) padj+=t.amount; else disb+=t.amount; }
    if(t.credit==='MEMBER_LOANS'){ if(rev) padj-=t.amount; else rep+=t.amount; }
    if(t.credit==='INTEREST_INCOME' && !rev) intRecd+=t.amount;
    if(t.debit==='INTEREST_INCOME') intRev+=t.amount;
  });
  let overduePrin=0, overdueInt=0;
  DB.members.forEach(m=>{ memberDueInfos(m.id, to).forEach(i=>{ overduePrin+=i.totalPrincipalDue; overdueInt+=i.totalInterestDue; }); });
  const loans = {open:accountBalance('MEMBER_LOANS',{upToDate:d0}), disb:mstR2(disb), rep:mstR2(rep), adj:mstR2(padj), close:accountBalance('MEMBER_LOANS',{upToDate:to}),
    interestReceived:mstR2(intRecd-intRev), interestOutstanding:mstR2(overdueInt), overduePrincipal:mstR2(overduePrin), overdueInterest:mstR2(overdueInt)};
  loans.diff = mstR2(loans.open+loans.disb-loans.rep+loans.adj-loans.close);
  const corpusObj = calculateCorpus(to);
  const funds = {cif:accountBalance('CIF',{upToDate:to}), rf:accountBalance('REVOLVING_FUND',{upToDate:to}),
    corpus: (corpusObj && typeof corpusObj==='object') ? corpusObj.total : corpusObj,
    capitalFund: (corpusObj && typeof corpusObj==='object') ? corpusObj.capitalFund : 0,
    tl:accountBalance('BANK_TL',{upToDate:to}), cc:accountBalance('BANK_CC',{upToDate:to}), otherLiab:accountBalance('OTHER_LIABILITIES',{upToDate:to})};
  const rp = mstReceiptsPayments(from, to);
  // members covered by the statements vs the ledger control totals
  const members = activeMembers();
  const sumSav = mstR2(members.reduce((s,m)=>s+memberSavingsBalance(m.id,to),0));
  const sumLoan = mstR2(members.reduce((s,m)=>s+DB.loans.filter(l=>l.memberId===m.id).reduce((a,l)=>a+accountBalance('MEMBER_LOANS',{loanId:l.id,upToDate:to}),0),0));
  return {from, to, d0, savings, loans, funds, rp, memberCount:members.length, sumSav, sumLoan,
    savingsOutside: mstR2(savings.close - sumSav), loansOutside: mstR2(loans.close - sumLoan)};
}
function mstFingerprint(from, to){
  const pt = DB.transactions.filter(t=>t.date>=from && t.date<=to);
  const s = [pt.length, mstR2(pt.reduce((a,t)=>a+t.amount,0)), accountBalance('MEMBER_SAVINGS',{upToDate:to}), accountBalance('MEMBER_LOANS',{upToDate:to}),
    accountBalance('CASH',{upToDate:to}), accountBalance('BANK',{upToDate:to}), accountBalance('MEMBER_SAVINGS',{upToDate:mstDayBefore(from)})].join('|');
  let h = 5381; for(let i=0;i<s.length;i++) h = ((h<<5)+h + s.charCodeAt(i)) | 0;
  return (h>>>0).toString(16)+':'+pt.length;
}

/* ---- control checks & pre-print validation ---- */
function mstControlChecks(from, to, cons){
  cons = cons || mstConsolidatedData(from,to);
  const out = [];
  const add = (label, status, detail)=>out.push({label, status, detail});
  const rp = cons.rp;
  add('Cash Book Closing Balance', Math.abs(rp.diff.CASH)<0.5?'ok':'bad', Math.abs(rp.diff.CASH)<0.5 ? rupee(rp.bookClose.CASH)+' — agrees with Receipts & Payments' : 'Difference '+rupee(rp.diff.CASH)+' between Cash Book ('+rupee(rp.bookClose.CASH)+') and Receipts & Payments ('+rupee(rp.close.CASH)+')');
  add('Bank Book Closing Balance', Math.abs(rp.diff.BANK)<0.5?'ok':'bad', Math.abs(rp.diff.BANK)<0.5 ? rupee(rp.bookClose.BANK)+' — agrees with Receipts & Payments' : 'Difference '+rupee(rp.diff.BANK)+' between Bank Book ('+rupee(rp.bookClose.BANK)+') and Receipts & Payments ('+rupee(rp.close.BANK)+')');
  const sd = Math.abs(cons.savingsOutside)<0.5, ld = Math.abs(cons.loansOutside)<0.5;
  add('Ledger Closing Balance — Member Savings', Math.abs(cons.savings.diff)>=0.5?'bad':(sd?'ok':'warn'),
    Math.abs(cons.savings.diff)>=0.5 ? 'Opening + movement does not equal closing; difference '+rupee(cons.savings.diff) :
    (sd ? 'Sum of member statements = ledger '+rupee(cons.savings.close) : 'Ledger '+rupee(cons.savings.close)+' vs active members '+rupee(cons.sumSav)+' — '+rupee(cons.savingsOutside)+' is held for members who are not Active (not in these statements)'));
  add('Ledger Closing Balance — Member Loans', Math.abs(cons.loans.diff)>=0.5?'bad':(ld?'ok':'warn'),
    Math.abs(cons.loans.diff)>=0.5 ? 'Opening + movement does not equal closing; difference '+rupee(cons.loans.diff) :
    (ld ? 'Sum of member statements = ledger '+rupee(cons.loans.close) : 'Ledger '+rupee(cons.loans.close)+' vs active members '+rupee(cons.sumLoan)+' — '+rupee(cons.loansOutside)+' belongs to members who are not Active'));
  const tbA = mstTrialBalanceAsOf(to), tbN = generateTrialBalance();
  add('Trial Balance Status', (tbA.diff===0 && tbN.diff===0)?'ok':'bad', (tbA.diff===0 && tbN.diff===0) ? 'Debit = Credit as at '+fmtDate(to)+' and today' : 'Difference '+rupee(Math.abs(tbA.diff||tbN.diff))+' (as at period end '+rupee(Math.abs(tbA.diff))+', today '+rupee(Math.abs(tbN.diff))+')');
  let reconStatus='warn', reconDetail='No bank reconciliation has been recorded';
  try{
    const rc = computeBankRecon();
    if(DB.bankRecon && DB.bankRecon.statementDate){
      if(!rc.tallies){ reconStatus='bad'; reconDetail='Last recorded reconciliation (statement date '+fmtDate(DB.bankRecon.statementDate)+') shows a difference of '+rupee(rc.diff); }
      else if(DB.bankRecon.statementDate < to){ reconStatus='warn'; reconDetail='Reconciled up to '+fmtDate(DB.bankRecon.statementDate)+' — before the end of this period'; }
      else { reconStatus='ok'; reconDetail='Reconciled (statement date '+fmtDate(DB.bankRecon.statementDate)+')'; }
    }
  }catch(e){}
  add('Bank Reconciliation Status', reconStatus, reconDetail);
  const dq = runDataQuality(); const red = dq.filter(i=>i.sev==='red').length, amber = dq.filter(i=>i.sev==='amber').length;
  add('Data Quality Status', red?'bad':(amber?'warn':'ok'), red+' critical, '+amber+' warning(s)');
  const b = mstMonthBounds(from.slice(0,7)); const isMonth = (from===b.from && to===b.to);
  const closed = isMonth ? isPeriodClosed(from) : (DB.closedPeriods.length>0 && mstMonthsInRange(from,to).every(ym=>isPeriodClosed(ym+'-01')));
  add('Month-End Closing Status', closed?'ok':'warn', closed ? 'Period is closed' : 'Period is not closed yet — figures can still change');
  return out;
}
function mstMonthsInRange(from,to){ const out=[]; let ym=from.slice(0,7); const end=to.slice(0,7); let guard=0; while(ym<=end && guard++<600){ out.push(ym); const [y,m]=ym.split('-').map(Number); ym = new Date(Date.UTC(y,m,1)).toISOString().slice(0,7); } return out; }
function mstClosedMonthIntegrity(to){
  const issues = [], notes = [];
  (DB.closedPeriods||[]).filter(ym=>ym<=to.slice(0,7)).forEach(ym=>{
    const closeEntry = (DB.auditLog||[]).find(a=>a.action==='MONTH_CLOSE' && (a.details||'').startsWith(ym+' '));
    const reopenEntry = (DB.auditLog||[]).find(a=>a.action==='REOPEN_PERIOD' && (a.details||'').startsWith(ym+' '));
    if(!closeEntry || (reopenEntry && reopenEntry.ts>closeEntry.ts)) return;
    const late = DB.transactions.filter(t=>t.date.slice(0,7)===ym && t.createdAt && t.createdAt>closeEntry.ts);
    if(late.length) issues.push(ym+': '+late.length+' transaction(s) dated in this closed month were created after it was closed');
    const rev = DB.transactions.filter(t=>t.date.slice(0,7)===ym && t.reversed && t.modifiedAt && t.modifiedAt>closeEntry.ts);
    if(rev.length) notes.push(ym+': '+rev.length+' entr'+(rev.length>1?'ies':'y')+' reversed after closing (correction by reversal is the permitted method)');
  });
  return {issues, notes};
}
function mstValidate(from, to){
  const items = [];
  const add = (label, sev, ok, detail)=>items.push({label, sev, ok, detail});
  const cons = mstConsolidatedData(from,to);
  const controls = mstControlChecks(from,to,cons);
  const tb = controls.find(c=>c.label==='Trial Balance Status');
  add('Trial Balance tallies', 'red', tb.status==='ok', tb.detail);
  // cash never negative on any date in the period (and at period end)
  let minCash = accountBalance('CASH',{upToDate:mstDayBefore(from)}), minDate = mstDayBefore(from);
  Array.from(new Set(DB.transactions.filter(t=>t.date>=from&&t.date<=to).map(t=>t.date))).sort().slice(0,500).forEach(d=>{ const b=accountBalance('CASH',{upToDate:d}); if(b<minCash){ minCash=b; minDate=d; } });
  add('Cash is not negative', 'red', minCash>=-0.005, minCash>=-0.005 ? 'Lowest cash in the period '+rupee(minCash) : 'Cash was '+rupee(minCash)+' on '+fmtDate(minDate));
  const bankClose = accountBalance('BANK',{upToDate:to});
  add('Bank balance is valid', 'red', bankClose>=-0.005, 'Bank balance at period end '+rupee(bankClose));
  const members = activeMembers();
  const mdata = members.map(m=>mstMemberData(m.id,from,to));
  const sBad = mdata.filter(d=>d && (Math.abs(d.savings.diff)>=0.5 || Math.abs(d.checks.runningSavingsDiff)>=0.5));
  add('Savings balances reconcile', 'red', sBad.length===0 && Math.abs(cons.savings.diff)<0.5, sBad.length ? sBad.length+' member statement(s) do not reconcile with the savings ledger' : 'Every member\'s opening + movement = closing');
  const lBad = mdata.filter(d=>d && (d.checks.loanDiffs.some(x=>Math.abs(x)>=0.5) || Math.abs(d.checks.runningLoanDiff)>=0.5 || Math.abs(d.checks.loanSectionVsLedger)>=0.5));
  add('Loan outstanding reconciles', 'red', lBad.length===0 && Math.abs(cons.loans.diff)<0.5, lBad.length ? lBad.length+' member statement(s) do not reconcile with the loan ledger' : 'Every loan\'s opening + movement = closing');
  const orphan = DB.loans.filter(l=>!DB.members.some(m=>m.id===l.memberId));
  add('No orphan member loans', 'red', orphan.length===0, orphan.length ? orphan.length+' loan(s) belong to a member who does not exist ('+orphan.slice(0,3).map(l=>l.id).join(', ')+')' : 'All loans belong to a member');
  const seen = new Set(), dup = [];
  DB.loans.forEach(l=>{ if(seen.has(l.id)) dup.push(l.id); seen.add(l.id); });
  add('No duplicate loan IDs', 'red', dup.length===0, dup.length ? 'Duplicate: '+dup.join(', ') : 'All loan IDs are unique');
  const bad = DB.transactions.filter(t=>t.date<=to && (!mstValidDate(t.date) || !(t.amount>0) || !isFinite(t.amount) || !t.debit || !t.credit || t.debit===t.credit));
  add('No invalid transactions', 'red', bad.length===0, bad.length ? bad.length+' transaction(s) have a missing/invalid date, amount or account' : 'All transactions are well-formed');
  const dateOk = mstValidDate(from) && mstValidDate(to) && from<=to;
  add('Month-end date is valid', 'red', dateOk, dateOk ? 'Period '+fmtDate(from)+' to '+fmtDate(to) : 'Invalid From/To date');
  const future = dateOk && to>=todayStr();
  add('Period is complete', 'amber', !future, future ? 'The period has not ended yet — figures are not final' : 'Period has ended');
  const integ = mstClosedMonthIntegrity(to);
  add('Closed-month transactions not improperly altered', 'red', integ.issues.length===0, integ.issues.length ? integ.issues.join('; ') : ('No transaction was added to a closed month after closing'+(integ.notes.length?(' ('+integ.notes.join('; ')+')'):'')));
  const h = mstHistEntry(from,to);
  if(h && h.fingerprint){ const fp = mstFingerprint(from,to); add('Figures unchanged since first generated', 'amber', fp===h.fingerprint, fp===h.fingerprint ? 'Same figures as when first generated on '+fmtDate((h.firstGeneratedAt||'').slice(0,10)) : 'Figures differ from the first generation (a backdated entry or a reopened period may have changed this month)'); }
  const dqc = controls.find(c=>c.label==='Data Quality Status');
  add('Data Quality — no critical issues', 'red', dqc.status!=='bad', dqc.detail);
  const critical = items.filter(i=>!i.ok && i.sev==='red');
  return {items, critical, warnings: items.filter(i=>!i.ok && i.sev==='amber'), cons, controls, mdata};
}

/* ---- statement history (record of what was generated / printed / shared / sent) ----
   Only metadata is stored (counts, dates, check result, a fingerprint of the key figures). The
   statements themselves are NEVER stored: they are regenerated on demand from the ledger, so a
   closed month can be reproduced later without duplicating any transaction record. */
function mstHistKey(from,to){ return from+'_'+to; }
function mstHistEntry(from,to){ return (DB.statementHistory||[]).find(h=>h.key===mstHistKey(from,to)); }
function mstGenerate(from, to){
  if(!DB.statementHistory) DB.statementHistory = [];
  const v = mstValidate(from,to);
  const fp = mstFingerprint(from,to);
  const now = nowStamp(); const b = mstMonthBounds(from.slice(0,7));
  const closed = v.controls.find(c=>c.label==='Month-End Closing Status').status==='ok';
  let h = mstHistEntry(from,to);
  if(!h){
    h = {key:mstHistKey(from,to), from, to, label:mstPeriodLabel(from,to), ym:(from===b.from&&to===b.to)?from.slice(0,7):'',
      firstGeneratedAt:now, generatedCount:0, printedCount:0, sharedCount:0, printedAt:'', sharedAt:'', sentAt:'', sentBy:'', fingerprint:fp, fingerprintChanged:false};
    DB.statementHistory.push(h);
  } else if(h.fingerprint!==fp){ h.fingerprintChanged = true; }
  h.lastGeneratedAt = now; h.generatedCount++; h.members = v.mdata.length; h.statements = v.mdata.length + 1;
  h.checksPassed = v.critical.length===0; h.criticalCount = v.critical.length; h.closed = closed; h.generatedBy = DB.settings.currentUserName;
  logAudit('MONTHLY_STATEMENTS_GENERATED', h.label+': '+h.members+' member statement(s) + consolidated; accounting checks '+(h.checksPassed?'passed':'FAILED ('+h.criticalCount+' critical)')+'; month '+(closed?'closed':'not closed')+(h.fingerprintChanged?'; figures differ from first generation':''));
  saveDB();
  return h;
}
function mstEnsureGenerated(from,to){ return mstHistEntry(from,to) || mstGenerate(from,to); }
function mstMark(kind, n){
  const u = mstUI(); const h = mstEnsureGenerated(u.from,u.to); const now = nowStamp();
  if(kind==='printed'){ h.printedAt = now; h.printedCount += (n||1); logAudit('MONTHLY_STATEMENTS_PRINTED', h.label+': print dialog opened for '+(n||1)+' statement(s)'); }
  if(kind==='shared'){ h.sharedAt = now; h.sharedCount += (n||1); logAudit('MONTHLY_STATEMENTS_SHARED', h.label+': WhatsApp/Email link opened ('+(n||1)+')'); }
  saveDB();
}
function mstNoteShared(){ try{ mstMark('shared',1); }catch(e){} }
function mstStatusBadges(h){
  if(!h) return badge('Not generated','amber');
  return [badge('Generated','green'), h.printedAt?badge('Printed','green'):badge('Not printed','grey'), h.sharedAt?badge('Shared','green'):badge('Not shared','grey'), h.sentAt?badge('Sent','green'):badge('Not sent','grey')].join(' ');
}
function markMonthlyStatementsSent(){
  const u = mstUI(); const ym = monthKey(todayStr());
  const validPeriod = mstValidDate(u.from) && mstValidDate(u.to) && u.from<=u.to;
  if(validPeriod){
    const h = mstEnsureGenerated(u.from,u.to); h.sentAt = nowStamp(); h.sentBy = DB.settings.currentUserName;
  }
  // The current month's reminder is cleared ONLY when the period marked as sent is the one
  // currently required (the previous completed month). Marking any other (historical) period
  // updates just that period's history record.
  const reqB = mstMonthBounds(mstPrevMonthKey(todayStr()));
  const isRequiredPeriod = validPeriod && u.from===reqB.from && u.to===reqB.to;
  if(isRequiredPeriod) DB.settings.lastMonthlyStatementsYM = ym;
  logAudit('MONTHLY_STATEMENTS_SENT', 'Monthly Savings & Loan statements marked as sent'+(validPeriod?(' for '+mstPeriodLabel(u.from,u.to)):'')+' ('+activeMembers().length+' member(s))'+(isRequiredPeriod?'; reminder cleared for '+ym+'.':'; current-month reminder unchanged.'));
  flash('ok','Marked as sent — recorded in the statement history and audit trail.'); render();
}
// concise WhatsApp/Email text — presentation only; the printed statement never uses this text.
function mstMemberText(d){
  const p = d.position, lines = [(DB.profile.name||'SHG')+' — '+aiT('Monthly Statement','मासिक विवरण')+' '+mstPeriodLabel(d.from,d.to), d.member.name+' ('+d.member.id+'), '+aiT('as on','दिनांक')+' '+fmtDate(d.to), '',
    aiT('Savings','बचत')+': '+aiT('Opening','प्रारंभिक')+' '+rupee(d.savings.open)+', '+aiT('Deposited','जमा')+' '+rupee(d.savings.dep)+', '+aiT('Withdrawn','निकासी')+' '+rupee(d.savings.wd)+', '+aiT('Closing','अंतिम')+' '+rupee(d.savings.close)];
  d.loans.forEach(l=>lines.push(aiT('Loan','ऋण')+' '+l.loan.id+': '+aiT('Principal outstanding','मूलधन शेष')+' '+rupee(l.prin.close)+', '+aiT('Repaid this period','इस अवधि में चुकाया')+' '+rupee(l.prin.rep)+' + '+aiT('Interest','ब्याज')+' '+rupee(l.int.paid)+(l.inst.closeOverdue>0.5?(', '+aiT('Overdue','अतिदेय')+' '+rupee(l.inst.closeOverdue)):'')+(l.inst.next?(', '+aiT('Next due','अगली देय तिथि')+' '+fmtDate(l.inst.next)):'')));
  lines.push('', aiT('Loan principal payable to SHG','एसएचजी को देय ऋण मूलधन')+': '+rupee(p.loanPrincipal)+'  |  '+aiT('Interest due','देय ब्याज')+': '+rupee(p.interestDue));
  return lines.join('\n');
}

/* ---- document rendering (print-ready) ---- */
function mstA(n){ return rightCell(rupee(n||0)); }
function mstT(headers, rows, opts){
  opts = opts||{};
  let h = `<table class="stmt-table${opts.cls?(' '+opts.cls):''}"><thead><tr>${headers.map((x,i)=>`<th${(opts.num&&opts.num.includes(i))?' class="num"':''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>`;
  rows.forEach(r=>{
    const bold = r.bold; const cells = r.cells || r;
    h += '<tr'+(bold?' class="stmt-total"':'')+'>' + cells.map(c=>{
      if(typeof c==='string' && c.startsWith('§R§')) return `<td class="num">${c.slice(3)}</td>`;
      return `<td>${c}</td>`;
    }).join('') + '</tr>';
  });
  return h+'</tbody></table>';
}
function mstShgHeaderHTML(){
  const p = DB.profile, b = (p.banks||[])[0];
  const loc = [p.village,p.gp,p.block,p.district,p.state].filter(Boolean).map(esc).join(' / ');
  return `<div class="stmt-shg"><div class="stmt-shgname">${esc(p.name||aiT('Self Help Group','स्वयं सहायता समूह'))}</div>
    <div>${loc || '&nbsp;'}</div>
    <div class="stmt-small">${aiT('Village / GP / Block / District / State','गाँव / ग्राम पंचायत / ब्लॉक / जिला / राज्य')}${p.shgId?(' &nbsp;|&nbsp; '+aiT('SHG ID','एसएचजी आईडी')+': '+esc(p.shgId)):''}${b?(' &nbsp;|&nbsp; '+aiT('Bank','बैंक')+': '+esc(b.bank||'')+(b.accno?(' A/c '+esc(b.accno)):'')):''}</div></div>`;
}
function mstKV(rows){ return mstT([aiT('Particular','विवरण'),aiT('Details','ब्यौरा')], rows.map(r=>[esc(r[0]), r[2]?r[1]:esc(r[1]||'—')]), {cls:'stmt-kv'}); }
function mstMemberDocHTML(d){
  const m = d.member, lbl = mstPeriodLabel(d.from,d.to);
  const P = aiT('Particular','विवरण'), AMT = aiT('Amount (₹)','राशि (₹)');
  let h = `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}
    <h3 class="stmt-title">${aiT('MEMBER MONTHLY STATEMENT','सदस्य मासिक विवरण')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(lbl)}</b></span><span>${aiT('Financial Year','वित्तीय वर्ष')}: <b>${esc(mstFYLabel(d.from))}</b></span><span>${aiT('Period','अवधि')}: ${esc(fmtDate(d.from))} – ${esc(fmtDate(d.to))}</span></div>`;
  h += `<h4>${aiT('Member Details','सदस्य विवरण')}</h4>` + mstKV([
    [aiT('Member ID','सदस्य आईडी'), m.id], [aiT('Member Name','सदस्य का नाम'), m.name], [aiT('Father\'s/Husband\'s Name','पिता/पति का नाम'), m.fatherHusband],
    [aiT('Date of Joining','जुड़ने की तिथि'), m.doj?fmtDate(m.doj):(m.joinDate?fmtDate(m.joinDate):'')], [aiT('Mobile','मोबाइल'), m.mobile]]);
  const s = d.savings;
  h += `<h4>${aiT('Savings Statement','बचत विवरण')}</h4>` + mstT([P,AMT],[
    [aiT('Opening Savings Balance','प्रारंभिक बचत शेष'), mstA(s.open)], [aiT('Savings Deposited During Month','माह में जमा बचत'), mstA(s.dep)],
    [aiT('Savings Withdrawn During Month','माह में निकाली गई बचत'), mstA(s.wd)], [aiT('Other Savings Adjustments (reversals / brought-forward)','अन्य बचत समायोजन (उलटाव / आगे लाया गया)'), mstA(s.adj)],
    {cells:[aiT('Closing Savings Balance','अंतिम बचत शेष'), mstA(s.close)], bold:true}], {num:[1]});
  if(!d.loans.length) h += `<h4>${aiT('Loan Statement','ऋण विवरण')}</h4><p class="stmt-small">${aiT('No loan outstanding or transacted in this period.','इस अवधि में कोई ऋण बकाया या लेन-देन नहीं।')}</p>`;
  d.loans.forEach(L=>{
    const ln = L.loan;
    h += `<div class="stmt-loan"><h4>${aiT('Loan','ऋण')} ${esc(ln.id)}</h4>` + mstKV([
      [aiT('Loan ID','ऋण आईडी'), ln.id], [aiT('Loan Date','ऋण तिथि'), fmtDate(ln.disbursementDate||ln.sanctionDate)], [aiT('Purpose','उद्देश्य'), ln.purpose],
      [aiT('Principal Amount','मूलधन राशि'), rupee(ln.principal)], [aiT('Interest Rate','ब्याज दर'), (ln.interestRate||0)+'% '+aiT('p.a.','वार्षिक')],
      [aiT('Interest Method','ब्याज पद्धति'), (ln.interestMethod==='reducing')?aiT('Reducing balance','घटते शेष पर'):aiT('Flat','फ्लैट')],
      [aiT('Instalments','किस्तें'), String(ln.instalments||'')], [aiT('Frequency','आवृत्ति'), ln.frequency||'Monthly'], [aiT('Loan Status','ऋण स्थिति'), L.status]]);
    h += `<h5>${aiT('Monthly Loan Movement (Principal)','मासिक ऋण गतिविधि (मूलधन)')}</h5>` + mstT([P,AMT],[
      [aiT('Opening Principal Outstanding','प्रारंभिक मूलधन शेष'), mstA(L.prin.open)], [aiT('Principal Disbursed During Month','माह में वितरित मूलधन'), mstA(L.prin.disb)],
      [aiT('Principal Repaid During Month','माह में चुकाया मूलधन'), mstA(L.prin.rep)], [aiT('Reversal Adjustments, if any','उलटाव समायोजन, यदि कोई'), mstA(L.prin.adj)],
      {cells:[aiT('Closing Principal Outstanding','अंतिम मूलधन शेष'), mstA(L.prin.close)], bold:true}], {num:[1]});
    h += `<h5>${aiT('Interest','ब्याज')}</h5>` + mstT([P,AMT],[
      [aiT('Opening Interest Due','प्रारंभिक देय ब्याज'), mstA(L.int.open)], [aiT('Interest Accrued/Due During Month','माह में देय ब्याज'), mstA(L.int.accrued)],
      [aiT('Interest Paid During Month','माह में चुकाया ब्याज'), mstA(L.int.paid)],
      [aiT('Interest payments reversed during month','माह में उलटे गए ब्याज भुगतान'), mstA(L.int.reversed)],
      [aiT('Interest Adjustment, if any (reversal / advance — derived)','ब्याज समायोजन, यदि कोई (उलटाव / अग्रिम — व्युत्पन्न)'), mstA(L.int.adj)],
      {cells:[aiT('Closing Interest Due','अंतिम देय ब्याज'), mstA(L.int.close)], bold:true}], {num:[1]});
    h += `<h5>${aiT('Instalment / Due Information','किस्त / देय जानकारी')}</h5>` + mstT([P,AMT],[
      [aiT('Instalment(s) falling due during month','माह में देय किस्तें'), esc(String(L.inst.count))], [aiT('Principal due','देय मूलधन'), mstA(L.inst.prin)], [aiT('Interest due','देय ब्याज'), mstA(L.inst.int)],
      [aiT('Total due','कुल देय'), mstA(L.inst.total)], [aiT('Principal paid','चुकाया मूलधन'), mstA(L.inst.paidPrin)], [aiT('Interest paid','चुकाया ब्याज'), mstA(L.inst.paidInt)],
      [aiT('Arrears carried forward (opening overdue)','आगे लाया गया बकाया (प्रारंभिक अतिदेय)'), mstA(L.inst.arrearsBF)],
      {cells:[aiT('Closing overdue amount (Principal + Interest)','अंतिम अतिदेय राशि (मूलधन + ब्याज)'), mstA(L.inst.closeOverdue)], bold:true},
      [aiT('— of which Principal','— जिसमें मूलधन'), mstA(L.inst.closeOverduePrin)], [aiT('— of which Interest','— जिसमें ब्याज'), mstA(L.inst.closeOverdueInt)],
      [aiT('Next due date','अगली देय तिथि'), L.inst.next?esc(fmtDate(L.inst.next)):'—']], {num:[1]});
    h += `</div>`;
  });
  h += `<h4>${aiT('Transaction Details','लेन-देन विवरण')}</h4>`;
  if(!d.rows.length) h += `<p class="stmt-small">${aiT('No transactions during this period.','इस अवधि में कोई लेन-देन नहीं।')}</p>`;
  else {
    const tot = d.rows.reduce((a,r)=>({sav:a.sav+r.sav,prin:a.prin+r.prin,int:a.int+r.int,other:a.other+r.other}),{sav:0,prin:0,int:0,other:0});
    h += mstT([aiT('Date','तिथि'),aiT('Particulars','विवरण'),aiT('Savings (+Dep / −Wd)','बचत (+जमा / −निकासी)'),aiT('Loan Principal (+Disb / −Repaid)','ऋण मूलधन (+वितरण / −चुकौती)'),aiT('Interest Paid','ब्याज भुगतान'),aiT('Other','अन्य'),aiT('Savings Balance','बचत शेष'),aiT('Loan Principal Balance','ऋण मूलधन शेष')],
      d.rows.map(r=>[esc(fmtDate(r.date)), esc(r.particulars), mstA(r.sav), mstA(r.prin), mstA(r.int), mstA(r.other), mstA(r.savBal), mstA(r.loanBal)])
      .concat([{cells:[ '', aiT('Total for the period','अवधि का कुल'), mstA(tot.sav), mstA(tot.prin), mstA(tot.int), mstA(tot.other), '', ''], bold:true}]), {num:[2,3,4,5,6,7], cls:'stmt-txn'});
  }
  const p = d.position;
  h += `<h4>${aiT('Member Financial Position as at Month-End','माह-अंत पर सदस्य की वित्तीय स्थिति')} (${esc(fmtDate(d.to))})</h4>` + mstT([P,AMT],[
    [aiT('Savings Balance (payable by SHG to member)','बचत शेष (एसएचजी द्वारा सदस्य को देय)'), mstA(p.savings)],
    [aiT('Total Loan Principal Outstanding','कुल ऋण मूलधन शेष'), mstA(p.loanPrincipal)], [aiT('Interest Due','देय ब्याज'), mstA(p.interestDue)],
    {cells:[aiT('Total Amount Payable to SHG (Principal + Interest)','एसएचजी को देय कुल राशि (मूलधन + ब्याज)'), mstA(p.payableToShg)], bold:true},
    [aiT('Net Member Position — derived figure for information only (Savings − Amount Payable to SHG)','सदस्य की शुद्ध स्थिति — केवल जानकारी हेतु व्युत्पन्न (बचत − एसएचजी को देय)'), mstA(p.derivedNet)]], {num:[1]});
  h += `<p class="stmt-note">${aiT('Loan outstanding is an amount payable by the member to the SHG. Savings balance is an amount payable by the SHG to the member, subject to the SHG\'s rules and records.','ऋण शेष सदस्य द्वारा एसएचजी को देय राशि है। बचत शेष एसएचजी द्वारा सदस्य को देय राशि है, जो एसएचजी के नियमों और अभिलेखों के अधीन है।')}</p>`;
  h += `<p class="stmt-small">${aiT('Prepared from the SHG\'s books of account. Generated on','एसएचजी की लेखा पुस्तकों से तैयार। तैयार किया गया')} ${esc(fmtDate(todayStr()))}.</p></section>`;
  return h;
}
function mstCertificationHTML(){
  const p = DB.profile;
  return `<h4>${aiT('Certification','प्रमाणन')}</h4><p>${aiT('We certify that the above statement has been prepared from the books and records of the Self Help Group for the month shown above and represents the transactions recorded in the SHG\'s accounting system.','हम प्रमाणित करते हैं कि उपरोक्त विवरण स्वयं सहायता समूह की लेखा पुस्तकों और अभिलेखों से ऊपर दर्शाए माह के लिए तैयार किया गया है और यह समूह की लेखा प्रणाली में दर्ज लेन-देन को दर्शाता है।')}</p>` +
    mstT([aiT('Designation','पदनाम'),aiT('Name','नाम'),aiT('Signature','हस्ताक्षर')],[
      [aiT('President','अध्यक्ष'), esc(p.president||''), '<div class="stmt-sign"></div>'], [aiT('Secretary','सचिव'), esc(p.secretary||''), '<div class="stmt-sign"></div>'],
      [aiT('Treasurer','कोषाध्यक्ष'), esc(p.treasurer||''), '<div class="stmt-sign"></div>'],
      [aiT('Date','तिथि'), '', '<div class="stmt-sign"></div>'], [aiT('Place','स्थान'), esc(p.village||''), '<div class="stmt-sign"></div>']], {cls:'stmt-sig'});
}
function mstControlTableHTML(controls){
  const sym = {ok:'✓ '+aiT('Reconciled','मिलान'), warn:'⚠ '+aiT('Attention Required','ध्यान आवश्यक'), bad:'✕ '+aiT('Difference Found','अंतर पाया गया')};
  return mstT([aiT('Control','नियंत्रण'),aiT('Status','स्थिति'),aiT('Detail','विवरण')], controls.map(c=>[esc(c.label), `<span class="stmt-st ${c.status}">${sym[c.status]}</span>`, esc(c.detail)]), {cls:'stmt-ctl'});
}
function mstConsolidatedDocHTML(c, controls){
  const lbl = mstPeriodLabel(c.from,c.to), P = aiT('Particular','विवरण'), AMT = aiT('Amount (₹)','राशि (₹)');
  const s = c.savings, l = c.loans, f = c.funds, rp = c.rp;
  let h = `<section class="stmt-page stmt-landscape">${mstShgHeaderHTML()}
    <h3 class="stmt-title">${aiT('SHG CONSOLIDATED MONTHLY STATEMENT','एसएचजी समेकित मासिक विवरण')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(lbl)}</b></span><span>${aiT('Financial Year','वित्तीय वर्ष')}: <b>${esc(mstFYLabel(c.from))}</b></span><span>${aiT('Period','अवधि')}: ${esc(fmtDate(c.from))} – ${esc(fmtDate(c.to))}</span><span>${aiT('Active members','सक्रिय सदस्य')}: ${c.memberCount}</span></div>`;
  h += `<div class="stmt-cols"><div>
    <h4>A. ${aiT('Member Savings Summary','सदस्य बचत सारांश')}</h4>` + mstT([P,AMT],[
      [aiT('Opening Member Savings','प्रारंभिक सदस्य बचत'), mstA(s.open)], [aiT('Savings During Month','माह में बचत'), mstA(s.dep)], [aiT('Withdrawals During Month','माह में निकासी'), mstA(s.wd)],
      [aiT('Reversals / brought-forward adjustments','उलटाव / आगे लाए गए समायोजन'), mstA(s.adj)], {cells:[aiT('Closing Member Savings','अंतिम सदस्य बचत'), mstA(s.close)], bold:true}], {num:[1]}) +
    `<h4>B. ${aiT('Internal Loan Summary','आंतरिक ऋण सारांश')}</h4>` + mstT([P,AMT],[
      [aiT('Opening Loan Outstanding','प्रारंभिक ऋण शेष'), mstA(l.open)], [aiT('New Loans During Month','माह में नए ऋण'), mstA(l.disb)], [aiT('Principal Repaid','चुकाया मूलधन'), mstA(l.rep)],
      [aiT('Reversal adjustments','उलटाव समायोजन'), mstA(l.adj)], {cells:[aiT('Closing Loan Outstanding','अंतिम ऋण शेष'), mstA(l.close)], bold:true},
      [aiT('Interest Received','प्राप्त ब्याज'), mstA(l.interestReceived)], [aiT('Interest Outstanding (due & unpaid)','बकाया ब्याज (देय एवं अदत्त)'), mstA(l.interestOutstanding)],
      [aiT('Overdue Principal','अतिदेय मूलधन'), mstA(l.overduePrincipal)], [aiT('Overdue Interest','अतिदेय ब्याज'), mstA(l.overdueInterest)]], {num:[1]}) +
    `<h4>C. ${aiT('Other Funds (shown separately — borrowed funds are not added to member savings)','अन्य निधियाँ (अलग दर्शाई गई — उधार निधि को सदस्य बचत में नहीं जोड़ा गया)')}</h4>` + mstT([P,AMT],[
      [aiT('CIF Outstanding','सीआईएफ बकाया'), mstA(f.cif)], [aiT('Revolving Fund','रिवॉल्विंग फंड'), mstA(f.rf)],
      [aiT('Corpus / Own Funds (Savings + Capital Fund + Revolving Fund)','कोष / स्वयं की निधि (बचत + पूंजी निधि + रिवॉल्विंग फंड)'), mstA(f.corpus)],
      [aiT('Bank Term Loan','बैंक सावधि ऋण'), mstA(f.tl)], [aiT('Bank Cash Credit','बैंक कैश क्रेडिट'), mstA(f.cc)], [aiT('Other Liabilities','अन्य देनदारियाँ'), mstA(f.otherLiab)]], {num:[1]}) +
    `</div><div>`;
  const cols = rp.cols, CL = {CASH:aiT('Cash','नकद'),BANK:aiT('Bank','बैंक'),UPI:'UPI'};
  const rowOf = (label, o)=>[label].concat(cols.map(cn=>mstA(o[cn]))).concat([mstA(cols.reduce((a,cn)=>a+(o[cn]||0),0))]);
  const sumRow = (label, o)=>({cells:rowOf(label,o), bold:true});
  const hdr = [P].concat(cols.map(cn=>CL[cn])).concat([aiT('Total','कुल')]);
  const nums = cols.map((_,i)=>i+1).concat([cols.length+1]);
  const rLab = {sav:'Member Savings',loanPrin:'Loan Repayment – Principal',interest:'Interest Received',cifrf:'CIF / RF Receipts',bankDraw:'Bank Loan Drawal',capital:'Capital / Opening Balance Introduced',otherRec:'Other Receipts (fines, donations, bank interest, etc.)'};
  const rHi = {sav:'सदस्य बचत',loanPrin:'ऋण चुकौती – मूलधन',interest:'प्राप्त ब्याज',cifrf:'सीआईएफ / आरएफ प्राप्तियाँ',bankDraw:'बैंक ऋण आहरण',capital:'पूंजी / प्रारंभिक शेष',otherRec:'अन्य प्राप्तियाँ (जुर्माना, दान, बैंक ब्याज आदि)'};
  const pLab = {disb:'Member Loan Disbursement',wd:'Savings Withdrawal',bankRepay:'Bank Loan Repayment',bankInt:'Bank Loan Interest Paid',cifrfRepay:'CIF / RF Repayment',expenses:'Expenses',bankCharges:'Bank Charges',capitalPay:'Capital Returned',otherPay:'Other Payments'};
  const pHi = {disb:'सदस्य ऋण वितरण',wd:'बचत निकासी',bankRepay:'बैंक ऋण चुकौती',bankInt:'बैंक ऋण ब्याज भुगतान',cifrfRepay:'सीआईएफ / आरएफ चुकौती',expenses:'व्यय',bankCharges:'बैंक शुल्क',capitalPay:'पूंजी वापसी',otherPay:'अन्य भुगतान'};
  const rrows = [{cells:rowOf(aiT('Opening Balance','प्रारंभिक शेष'), rp.open), bold:true}];
  Object.keys(rLab).forEach(k=>rrows.push(rowOf(aiT(rLab[k],rHi[k]), rp.rec[k])));
  rrows.push(sumRow(aiT('Total Receipts','कुल प्राप्तियाँ'), rp.totRec));
  Object.keys(pLab).forEach(k=>rrows.push(rowOf(aiT(pLab[k],pHi[k]), rp.pay[k])));
  rrows.push(sumRow(aiT('Total Payments','कुल भुगतान'), rp.totPay));
  rrows.push(rowOf(aiT('Cash ↔ Bank transfers in (contra)','नकद ↔ बैंक अंतरण प्राप्त'), rp.contraIn));
  rrows.push(rowOf(aiT('Cash ↔ Bank transfers out (contra)','नकद ↔ बैंक अंतरण भेजा'), rp.contraOut));
  rrows.push(sumRow(aiT('Closing Balance','अंतिम शेष'), rp.close));
  const totalFunds = mstR2(cols.reduce((a,cn)=>a+rp.close[cn],0));
  h += `<h4>${aiT('Monthly Receipts &amp; Payments Summary','मासिक प्राप्ति एवं भुगतान सारांश')}</h4>` + mstT(hdr, rrows, {num:nums}) +
    `<p class="stmt-small">${aiT('Closing Cash','अंतिम नकद')}: <b>${rupee(rp.close.CASH)}</b> &nbsp; ${aiT('Closing Bank','अंतिम बैंक')}: <b>${rupee(rp.close.BANK)}</b> &nbsp; ${aiT('Total Closing Funds','कुल अंतिम निधि')}: <b>${rupee(totalFunds)}</b></p>` +
    `</div></div>`;
  h += `<h4>${aiT('Accounting Control Check','लेखा नियंत्रण जाँच')}</h4>` + mstControlTableHTML(controls);
  h += mstCertificationHTML() + `</section>`;
  return h;
}
function mstControlSummaryHTML(v, from, to){
  const c = v.cons, mem = v.mdata;
  const sumOpen = mstR2(mem.reduce((a,d)=>a+d.savings.open,0)), sumClose = mstR2(mem.reduce((a,d)=>a+d.savings.close,0));
  const sumLoanClose = mstR2(mem.reduce((a,d)=>a+d.position.loanPrincipal,0)), sumInt = mstR2(mem.reduce((a,d)=>a+d.position.interestDue,0));
  const okS = Math.abs(sumClose-c.savings.close)<0.5, okL = Math.abs(sumLoanClose-c.loans.close)<0.5;
  const st = (ok, warnTxt)=>`<span class="stmt-st ${ok?'ok':'warn'}">${ok?'✓ '+aiT('Agrees','मेल खाता है'):'⚠ '+warnTxt}</span>`;
  let h = `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}<h3 class="stmt-title">${aiT('MONTHLY STATEMENT CONTROL SUMMARY','मासिक विवरण नियंत्रण सारांश')}</h3>
    <div class="stmt-meta"><span>${aiT('Month','माह')}: <b>${esc(mstPeriodLabel(from,to))}</b></span><span>${aiT('Member statements','सदस्य विवरण')}: ${mem.length}</span></div>`;
  h += mstT([aiT('Control','नियंत्रण'),aiT('Sum of all member statements','सभी सदस्य विवरणों का योग'),aiT('Accounting records (ledger)','लेखा अभिलेख (खाता-बही)'),aiT('Result','परिणाम')],[
    [aiT('Member savings — closing','सदस्य बचत — अंतिम'), mstA(sumClose), mstA(c.savings.close), st(okS, aiT('Difference','अंतर')+' '+rupee(c.savings.close-sumClose)+' — '+aiT('held for non-active members','गैर-सक्रिय सदस्यों के पास'))],
    [aiT('Member loan principal — closing','सदस्य ऋण मूलधन — अंतिम'), mstA(sumLoanClose), mstA(c.loans.close), st(okL, aiT('Difference','अंतर')+' '+rupee(c.loans.close-sumLoanClose)+' — '+aiT('non-active members','गैर-सक्रिय सदस्य'))],
    [aiT('Member savings — opening','सदस्य बचत — प्रारंभिक'), mstA(sumOpen), mstA(c.savings.open), st(Math.abs(sumOpen-c.savings.open)<0.5, aiT('Difference','अंतर')+' '+rupee(c.savings.open-sumOpen))],
    [aiT('Interest due & unpaid','देय एवं अदत्त ब्याज'), mstA(sumInt), mstA(c.loans.interestOutstanding), st(Math.abs(sumInt-c.loans.interestOutstanding)<0.5, aiT('Difference','अंतर')+' '+rupee(c.loans.interestOutstanding-sumInt))]],
    {num:[1,2]});
  h += `<h4>${aiT('Accounting Control Check','लेखा नियंत्रण जाँच')}</h4>` + mstControlTableHTML(v.controls);
  if(v.critical.length) h += `<div class="stmt-warnbox">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}<ul>${v.critical.map(i=>'<li>'+esc(i.label)+' — '+esc(i.detail)+'</li>').join('')}</ul></div>`;
  h += `</section>`;
  return h;
}
function mstCoverHTML(v, from, to){
  return `<section class="stmt-page stmt-portrait">${mstShgHeaderHTML()}<h2 class="stmt-cover">${aiT('Monthly Member Statements','मासिक सदस्य विवरण')}</h2>
    <p class="stmt-cover2">${esc(mstPeriodLabel(from,to))} &nbsp;|&nbsp; ${esc(mstFYLabel(from))}</p>
    ${mstKV([[aiT('Period','अवधि'), fmtDate(from)+' – '+fmtDate(to)],[aiT('Members covered','शामिल सदस्य'), String(v.mdata.length)],[aiT('Contents','विषय-सूची'), aiT('Consolidated Monthly Statement, one statement per member (each on a new page), Control Summary','समेकित मासिक विवरण, प्रत्येक सदस्य का एक विवरण (नए पृष्ठ पर), नियंत्रण सारांश')],
      [aiT('Accounting checks','लेखा जाँच'), v.critical.length ? aiT('Issues found — please review before filing','समस्याएँ मिलीं — रिकॉर्ड में रखने से पहले देखें') : aiT('All critical checks passed','सभी महत्वपूर्ण जाँच सफल')],[aiT('Generated on','तैयार किया गया'), fmtDate(todayStr())]])}
    <p class="stmt-small">${aiT('This is a presentation of the SHG\'s accounting records. It does not change any entry.','यह एसएचजी के लेखा अभिलेखों की प्रस्तुति है। यह किसी प्रविष्टि को नहीं बदलता।')}</p></section>`;
}
function mstPrintStyle(label){
  const s = String((DB.profile.name||'SHG')+' — '+aiT('Monthly Statement','मासिक विवरण')+' — '+label).replace(/[\\"\n\r]/g,' ');
  return `<style>@page stmtp{size:A4 portrait;margin:17mm 12mm 16mm 12mm;@top-left{content:"${s}";font-size:8pt;color:#444}@bottom-center{content:"${aiT('Page','पृष्ठ')} " counter(page) " ${aiT('of','/')} " counter(pages);font-size:8pt;color:#444}}
@page stmtl{size:A4 landscape;margin:15mm 12mm 14mm 12mm;@top-left{content:"${s}";font-size:8pt;color:#444}@bottom-center{content:"${aiT('Page','पृष्ठ')} " counter(page) " ${aiT('of','/')} " counter(pages);font-size:8pt;color:#444}}</style>`;
}

/* ---- screens & actions ---- */
function mstOpenDoc(kind, memberId, autoPrint, printAnyway){
  const u = mstUI(), from = u.from, to = u.to;
  if(!mstValidDate(from) || !mstValidDate(to) || from>to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const v = mstValidate(from,to);
  let body = '', title = '';
  if(kind==='member'){
    const d = v.mdata.find(x=>x && x.member.id===memberId) || mstMemberData(memberId,from,to);
    if(!d){ flash('error','Member not found.'); render(); return; }
    body = mstMemberDocHTML(d); title = d.member.name;
  } else if(kind==='consolidated'){
    body = mstConsolidatedDocHTML(v.cons, v.controls); title = 'Consolidated Monthly Statement';
  } else {
    body = mstCoverHTML(v,from,to) + mstConsolidatedDocHTML(v.cons, v.controls) + v.mdata.filter(Boolean).map(mstMemberDocHTML).join('') + mstControlSummaryHTML(v,from,to);
    title = 'All members';
  }
  mstEnsureGenerated(from,to);
  window.__mstCurrent = {kind, memberId:memberId||'', from, to, count: kind==='all' ? v.mdata.length+3 : 1};
  const warn = (v.critical.length && kind!=='member') ? `<div class="msg err no-print">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))} (${v.critical.length})</div>` : '';
  openModal(`<button class="close" onclick="closeModal()">×</button>
    <div class="row no-print" style="margin-bottom:8px"><button class="btn" onclick="mstDoPrint()">🖨 ${aiT('Print','प्रिंट')}</button><button class="btn secondary" onclick="closeModal()">${aiT('Close','बंद करें')}</button>
    <span class="hint" style="align-self:center">${esc(title)} — ${esc(mstPeriodLabel(from,to))}. ${aiT('A4 print: choose "Save as PDF" or your printer; keep margins on Default and Headers/footers off.','A4 प्रिंट: "Save as PDF" या प्रिंटर चुनें; मार्जिन Default रखें और Headers/footers बंद रखें।')}</span></div>
    ${warn}${mstPrintStyle(mstPeriodLabel(from,to))}<div class="stmt-doc">${body}</div>`, true);
  try{ const md = document.querySelector('#modalRoot .modal'); if(md) md.style.maxWidth = (kind==='member' ? '900px' : '1180px'); }catch(e){}
  if(printAnyway) logAudit('STATEMENT_PRINT_ANYWAY', mstPeriodLabel(from,to)+': Print All opened despite '+v.critical.length+' critical accounting/data-quality item(s).');
  if(autoPrint) setTimeout(mstDoPrint, 350);
}
function mstDoPrint(){
  const c = window.__mstCurrent; if(!c) return;
  if(typeof document!=='undefined' && document.body && !document.body.classList.contains('modal-open')) return; // user closed the preview before the delayed auto-print fired
  const h = mstEnsureGenerated(c.from,c.to);
  h.printedAt = nowStamp(); h.printedCount += c.count;
  logAudit('MONTHLY_STATEMENTS_PRINTED', h.label+': print dialog opened for '+(c.kind==='all'?'all members':(c.kind==='consolidated'?'consolidated statement':'member '+c.memberId))+' (this records that printing was started, not that anything was sent)');
  saveDB();
  if(typeof window.print==='function') window.print();
}
// Print All Members — validates first; if critical issues exist the user can view them or print anyway.
function mstPrintAll(){
  const u = mstUI();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const v = mstValidate(u.from,u.to);
  if(!v.critical.length){ mstOpenDoc('all','',true); return; }
  openModal(`<button class="close" onclick="closeModal()">×</button><h3>${aiT('Review Required Before Printing','प्रिंट से पहले समीक्षा आवश्यक')}</h3>
    <div class="msg err">${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}</div>
    <div id="mstErrList" style="display:none">${tbl([aiT('Check','जाँच'),aiT('Problem','समस्या')], v.critical.map(i=>[esc(i.label), esc(i.detail)]))}</div>
    <p class="hint">${aiT('The app never alters data to make a statement tally. Fix the items, or print anyway — the printout will carry the warning.','ऐप विवरण मिलाने के लिए कभी डेटा नहीं बदलता। इन्हें ठीक करें, या फिर भी प्रिंट करें — प्रिंट में चेतावनी रहेगी।')}</p>
    <div class="row"><button class="btn secondary" onclick="document.getElementById('mstErrList').style.display='block'">${aiT('View Errors','त्रुटियाँ देखें')}</button><button class="btn danger" onclick="closeModal();mstOpenDoc('all','',true,true)">${aiT('Print Anyway','फिर भी प्रिंट करें')}</button><button class="btn secondary" onclick="closeModal()">${aiT('Cancel','रद्द करें')}</button></div>`);
}
function mstGenerateClick(){
  const u = mstUI();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ flash('error','Select a valid From and To date first.'); render(); return; }
  const h = mstGenerate(u.from,u.to);
  flash(h.checksPassed?'ok':'warn', 'Monthly statements generated for '+h.label+' — '+h.members+' member statement(s) + consolidated. Accounting checks '+(h.checksPassed?'passed.':'found '+h.criticalCount+' critical item(s) — review before printing.')); render();
}
function mstMarkSentClick(){ if(confirm('Mark these statements as SENT to members? Do this only after you have actually sent/handed them over. Printing or sharing alone does not count as sent.')) markMonthlyStatementsSent(); }
function mstTabsHTML(mode){
  return `<div class="row no-print" style="margin-bottom:8px"><button class="btn small ${mode==='members'?'':'secondary'}" onclick="go('monthlystatements')">${aiT('Member Statements','सदस्य विवरण')}</button><button class="btn small ${mode==='consolidated'?'':'secondary'}" onclick="go('consolidatedstatement')">${aiT('Consolidated Monthly Statement','समेकित मासिक विवरण')}</button></div>`;
}
function mstSelectorHTML(){
  const u = mstUI(); const fys = financialYearsAvailable();
  const months = mstSelectableMonths().filter(ym=>!u.fy || String(fyStartYearOf(mstMonthBounds(ym).from))===u.fy);
  return `<div class="card no-print"><div class="row">
    <div class="field"><label>Financial Year</label><select onchange="mstSetFY(this.value)">${fys.map(y=>`<option value="${y.value}" ${u.fy===y.value?'selected':''}>${esc(y.label)}</option>`).join('')}</select></div>
    <div class="field"><label>Month</label><select onchange="mstSetMonth(this.value)">${u.ym?'':'<option value="" selected>Custom range</option>'}${months.map(ym=>`<option value="${ym}" ${u.ym===ym?'selected':''}>${esc(mstMonthLabel(ym))}</option>`).join('')}</select></div>
    <div class="field"><label>From Date</label><input type="date" value="${esc(u.from)}" onchange="mstSetDate('from',this.value)"></div>
    <div class="field"><label>To Date</label><input type="date" value="${esc(u.to)}" onchange="mstSetDate('to',this.value)"></div></div>
    <p class="hint" style="margin:6px 0 0">Statements are produced strictly as at the period end: Opening = balance on the day before From; Closing = balance at To. Today's balances are never used. Default is the previous completed month.</p></div>`;
}
function mstHistoryHTML(){
  const hist = (DB.statementHistory||[]).slice().sort((a,b)=>a.from<b.from?1:-1);
  if(!hist.length) return `<div class="card"><h3>Statement History</h3><div class="empty">No statements generated yet.</div></div>`;
  return `<div class="card no-print"><h3>Statement History</h3>${tbl(['Month','Members','Generated','Printed / Shared / Sent','Checks','Month Closed',''], hist.map(h=>[
    esc(h.label), String(h.members||0), esc(fmtDate((h.lastGeneratedAt||'').slice(0,10)))+(h.generatedCount>1?(' ('+h.generatedCount+'×)'):''),
    (h.printedAt?badge('Printed '+fmtDate(h.printedAt.slice(0,10)),'green'):badge('Not printed','grey'))+' '+(h.sharedAt?badge('Shared '+fmtDate(h.sharedAt.slice(0,10)),'green'):badge('Not shared','grey'))+' '+(h.sentAt?badge('Sent '+fmtDate(h.sentAt.slice(0,10)),'green'):badge('Not sent','grey')),
    (h.checksPassed?badge('Passed','green'):badge('Issues','red'))+(h.fingerprintChanged?' '+badge('Figures changed since first generated','amber'):''),
    h.closed?badge('Closed','green'):badge('Open','amber'),
    `<button class="btn small secondary" onclick="mstReopenHistory('${esc(h.from)}','${esc(h.to)}')">Open / Regenerate</button>`]))}
    <p class="hint">Only the record that a statement was generated, printed, shared or sent is kept here — the statements themselves are always regenerated from the ledger, so nothing is duplicated and no earlier accounting data is overwritten.</p></div>`;
}
function mstReopenHistory(from,to){ const u = mstUI(); u.from=from; u.to=to; const b=mstMonthBounds(from.slice(0,7)); u.ym=(from===b.from&&to===b.to)?from.slice(0,7):''; u.fy=String(fyStartYearOf(from)); go('monthlystatements'); }
function mstChecksBannerHTML(v){
  let h = '';
  if(v.critical.length) h += `<div class="msg err no-print"><b>${esc(aiT('Statement generation should be reviewed because accounting/data-quality issues were found.','विवरण तैयार करने की समीक्षा की जानी चाहिए क्योंकि लेखा/डेटा-गुणवत्ता संबंधी समस्याएँ पाई गईं।'))}</b><ul style="margin:6px 0 0 18px">${v.critical.map(i=>'<li>'+esc(i.label)+' — '+esc(i.detail)+'</li>').join('')}</ul></div>`;
  else h += `<div class="msg ok no-print">All critical accounting checks passed for this period.</div>`;
  if(v.warnings.length) h += `<div class="msg amber no-print">${v.warnings.map(i=>esc(i.label)+' — '+esc(i.detail)).join('<br>')}</div>`;
  return h;
}
function viewMonthlyStatements(){ return mstScreen('members'); }
function viewConsolidatedStatement(){ return mstScreen('consolidated'); }
function mstScreen(mode){
  const members = activeMembers(); const u = mstUI();
  const alreadySentThisMonth = DB.settings.lastMonthlyStatementsYM===monthKey(todayStr());
  let html = `<div class="section-title"><div><h2>Monthly Member Statements</h2><div class="hint">Month-wise Savings &amp; Loan Statement – Printable SHG Record</div></div></div>`;
  html += `<div class="msg info no-print">A printable monthly record for every member and for the whole SHG, generated straight from the books — nothing is entered twice. Workflow: Enter transactions → Validate → Reconcile → Close month → Generate Monthly Statements → Print/Share → Preserve record. WhatsApp and email each need one tap per member to actually send (no page without a server can deliver to someone else's phone or inbox on its own).</div>`;
  if(alreadySentThisMonth) html += `<div class="msg ok no-print">Already marked as sent for ${esc(monthKey(todayStr()))}. You can still resend to anyone below.</div>`;
  html += mstTabsHTML(mode);
  if(!members.length){ html += `<div class="card"><div class="empty">No active members yet.</div></div>`; return html; }
  html += mstSelectorHTML();
  if(!mstValidDate(u.from) || !mstValidDate(u.to) || u.from>u.to){ html += `<div class="msg err">Select a valid From and To date.</div>`; return html + mstHistoryHTML(); }
  const v = mstValidate(u.from,u.to);
  const h = mstHistEntry(u.from,u.to);
  html += mstChecksBannerHTML(v);
  html += `<div class="card no-print"><div class="row" style="justify-content:space-between;align-items:center">
    <span><b>${esc(mstPeriodLabel(u.from,u.to))}</b> · ${members.length} active member(s) · Statements: ${mstStatusBadges(h)}</span>
    <span class="row"><button class="btn small" onclick="mstGenerateClick()">Generate Monthly Statements</button>
    <button class="btn small secondary" onclick="mstPrintAll()">Print All Members – Monthly Statements</button>
    <button class="btn small secondary" onclick="mstOpenDoc('consolidated')">View Consolidated</button>
    <button class="btn small secondary" onclick="mstOpenDoc('consolidated','',true)">Print Consolidated</button>
    <button class="btn secondary small" onclick="mstMarkSentClick()">Mark This Month as Sent</button></span></div></div>`;
  if(mode==='consolidated'){
    html += `<div class="card stmt-screen-doc"><div class="stmt-doc">${mstPrintStyle(mstPeriodLabel(u.from,u.to))}${mstConsolidatedDocHTML(v.cons, v.controls)}</div></div>` + mstHistoryHTML();
    return html;
  }
  html += `<div class="card">${tbl(['Member','Mobile','Email','Opening Savings','Closing Savings','Loan O/S (closing)','Overdue (closing)','Statement','Send via WhatsApp','Send via Email'],
    v.mdata.filter(Boolean).map(d=>{
      const m = d.member, text = mstMemberText(d);
      const wa = waLink(m.mobile, text);
      const mail = mailtoLink(m.email, (DB.profile.name||'SHG')+' — Monthly Statement — '+mstPeriodLabel(d.from,d.to)+' — '+m.name, text);
      const overdue = mstR2(d.loans.reduce((a,l)=>a+l.inst.closeOverdue,0));
      return [esc(m.name), esc(m.mobile||'—'), esc(m.email||'—'), rightCell(rupee(d.savings.open)), rightCell(rupee(d.savings.close)), rightCell(rupee(d.position.loanPrincipal)), rightCell(overdue>0.5?rupee(overdue):'—'),
        `<button class="btn small secondary" onclick="mstOpenDoc('member','${esc(m.id)}')">View Statement</button> <button class="btn small secondary" onclick="mstOpenDoc('member','${esc(m.id)}',true)">Print Statement</button>`,
        wa ? `<a class="btn small secondary" href="${wa}" target="_blank" rel="noopener" onclick="mstNoteShared()">WhatsApp</a>` : `<span class="hint">No mobile on file</span>`,
        mail ? `<a class="btn small secondary" href="${mail}" onclick="mstNoteShared()">Email</a>` : `<span class="hint">No email on file</span>`];
    }))}</div>`;
  html += `<p class="hint no-print">WhatsApp/Email carry a short summary only. The printed statement is built separately from the ledger and is always the complete record.</p>`;
  html += mstHistoryHTML();
  return html;
}

// Single place that builds export rows for every module, using internal field names.
// Both the plain Reports export and the LokOS-mapped export read from here, so the two
// can never drift apart or show conflicting figures.
function buildExportData(kind){
  if(kind==='members') return {headers:['MemberID','Name','FatherHusband','Mobile','Village','DOJ','Status'],
    rows: DB.members.map(m=>[m.id,m.name,m.fatherHusband,m.mobile,m.village,m.doj,m.status])};
  if(kind==='savings') return {headers:['MemberID','Name','ClosingSavingsBalance'],
    rows: activeMembers().map(m=>[m.id,m.name,memberSavingsBalance(m.id).toFixed(2)])};
  if(kind==='loans') return {headers:['LoanID','MemberID','Member','Purpose','Principal','InterestRate','InterestMethod','Instalments','Frequency','OutstandingPrincipal','InterestDue','Status','NextDueDate'],
    rows: DB.loans.map(l=>{ const due = memberDueInfos(l.memberId, todayStr()).find(d=>d.loan.id===l.id);
      return [l.id,l.memberId,memberName(l.memberId),l.purpose||'',l.principal,l.interestRate,l.interestMethod||'flat',l.instalments,l.frequency||'Monthly',
        loanOutstanding(l.id).principal.toFixed(2), due?due.totalInterestDue.toFixed(2):'0.00', l.status,l.nextDueDate]; })};
  if(kind==='cif') return {headers:['CIFID','Date','Source','Amount','Rate','InterestMethod','Instalments','Frequency','OutstandingLiability','InterestPaid','Status'],
    rows: DB.cif.map(c=>[c.id,c.date,c.source,c.amount,c.rate,c.interestMethod||'reducing',c.period,c.frequency||'Monthly',cifTrancheOutstanding(c.id).toFixed(2),cifInterestPaidTotal(c.id).toFixed(2),c.status||'Active'])};
  if(kind==='revolvingfund') return {headers:['Date','Source','Amount','Rate','PeriodMonths','OutstandingLiability'],
    rows: DB.revolvingFund.map(c=>[c.date,c.source,c.amount,c.rate,c.period,revolvingFundOutstanding().toFixed(2)])};
  if(kind==='bankloans') return {headers:['FacilityID','LoanAccountNo','Type','SanctionDate','SanctionedAmount','Utilised','NotUtilised','OutstandingPayable','Rate','Status'],
    rows: DB.bankLoans.map(b=>{ const utilised=bankLoanUtilised(b.id); return [b.id,b.loanAccountNo||'',b.type,b.sanctionDate,b.sanctionedAmount,utilised.toFixed(2),
      Math.max(0,b.sanctionedAmount-utilised).toFixed(2), bankLoanOutstanding(b.id).toFixed(2), b.rate, b.status]; })};
  if(kind==='attendance') return {headers:['MeetingDate','MemberID','Member','Present'],
    rows: DB.meetings.flatMap(mt=>activeMembers().map(m=>[mt.date,m.id,memberName(m.id), (mt.presentIds||[]).includes(m.id)?'Yes':'No']))};
  if(kind==='trialbalance'){ const tb = generateTrialBalance(); return {headers:['AccountHead','Debit','Credit'], rows: tb.rows.map(r=>[r.label, r.dr.toFixed(2), r.cr.toFixed(2)])}; }
  if(kind==='grading'){ const hist = Object.values(DB.grading.history).sort((a,b)=>a.ym<b.ym?-1:1);
    return {headers:['Month','PerformanceGrade','Score','DataQuality','FrameworkVersion'],
      rows: hist.map(h=>[h.ym, h.gradePending?'Pending':h.grade, h.overall.toFixed(1), h.dqStatus, h.ruleVersion])}; }
  if(kind==='dataquality'){ const issues = runDataQuality();
    return {headers:['Severity','Issue'], rows: issues.map(i=>[i.sev==='red'?'Critical':'Warning', i.text])}; }
  return {headers:['Date','VoucherNo','Type','Debit','Credit','Amount','MemberID','Narration'],
    rows: DB.transactions.map(t=>[t.date,t.voucherNo,t.type,t.debit,t.credit,t.amount,t.memberId,t.narration])};
}
function exportCSV(kind){
  const {headers, rows} = buildExportData(kind);
  downloadFile(kind+'_export.csv', toCSV(headers, rows));
  logAudit('EXPORT', kind+' CSV exported');
}
// LokOS-ready export: validates first, relabels headers through the configurable field
// mapping, and never exports silently over unresolved critical data-quality issues.
function generateLokOSExport(kind){
  const issues = runDataQuality();
  const red = issues.filter(i=>i.sev==='red');
  if(red.length>0){
    openModal(`<button class="close" onclick="closeModal()">×</button><h3>Export Blocked</h3>
      <div class="msg err">Export blocked — data quality issues require correction. ${red.length} critical issue${red.length>1?'s':''} must be resolved before a LokOS-ready export can be generated.</div>
      ${tbl(['Issue'], red.map(i=>[esc(i.text)]))}
      <div class="row" style="margin-top:10px"><button class="btn secondary" onclick="closeModal();go('dataquality')">Open Data Quality Check</button><button class="btn secondary" onclick="closeModal()">Close</button></div>`);
    logAudit('LOKOS_EXPORT_BLOCKED', kind+' export blocked — '+red.length+' critical data-quality issue(s)');
    return;
  }
  const {headers, rows} = buildExportData(kind);
  const map = DB.lokosMapping[kind];
  const mappedHeaders = map ? headers.map(h=>{ const f = map.find(x=>x.internal===h); return f ? f.lokos : h; }) : headers;
  downloadFile(kind+'_lokos_export.csv', toCSV(mappedHeaders, rows));
  logAudit('LOKOS_EXPORT', kind+' LokOS-mapped CSV exported — data quality was clean');
}
