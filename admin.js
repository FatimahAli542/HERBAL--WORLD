const SUPABASE_URL='https://rlppxfjidofufdkogvng.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_Todn-2rmlpNmfcI4qW67QA_gbG_W4Nt';
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[c]));
let state={herbs:[],questions:[],ratings:[]};

function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2500)}

async function isAdmin(){
  const {data,error}=await sb.rpc('is_admin');
  if(error) throw error;
  return data===true;
}

async function loadData(){
  const [herbs,questions,ratings]=await Promise.all([
    sb.from('herbs').select('*').order('created_at',{ascending:false}),
    sb.from('questions').select('*').order('created_at',{ascending:false}),
    sb.from('ratings').select('*').order('created_at',{ascending:false})
  ]);
  for(const r of [herbs,questions,ratings]) if(r.error) throw r.error;
  state={herbs:herbs.data||[],questions:questions.data||[],ratings:ratings.data||[]};
  render();
}

function render(){
  const pending=state.questions.filter(q=>q.status==='pending').length;
  $('#stats').innerHTML=`
    <div class="stat"><span>الأعشاب</span><b>${state.herbs.length}</b></div>
    <div class="stat"><span>أسئلة قيد الانتظار</span><b>${pending}</b></div>
    <div class="stat"><span>التقييمات</span><b>${state.ratings.length}</b></div>`;

  $('#herbsList').innerHTML=`<table><thead><tr><th>الاسم</th><th>العلمي</th><th>الفئة</th><th>الإجراءات</th></tr></thead><tbody>
    ${state.herbs.map(h=>`<tr><td>${esc(h.name_ar)}</td><td>${esc(h.scientific_name)}</td><td>${esc(h.category)}</td>
    <td><button class="small-btn" data-edit-herb="${esc(h.id)}">تعديل</button> <button class="danger-btn" data-delete-herb="${esc(h.id)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="4">لا توجد أعشاب</td></tr>'}
  </tbody></table>`;

  $('#questionsList').innerHTML=`<table><thead><tr><th>السؤال</th><th>الحالة</th><th>الإجابة</th><th>الإجراء</th></tr></thead><tbody>
    ${state.questions.map(q=>`<tr><td>${esc(q.question)}</td><td>${esc(q.status)}</td>
    <td><textarea data-answer="${esc(q.id)}" rows="3">${esc(q.answer)}</textarea></td>
    <td><button class="small-btn" data-answer-btn="${esc(q.id)}">حفظ الإجابة</button></td></tr>`).join('')||'<tr><td colspan="4">لا توجد أسئلة</td></tr>'}
  </tbody></table>`;

  $('#ratingsList').innerHTML=`<table><thead><tr><th>الفكرة</th><th>التصميم</th><th>المحتوى</th><th>التجربة</th><th>التعليق</th></tr></thead><tbody>
    ${state.ratings.map(r=>`<tr><td>${r.idea_rating||'-'}</td><td>${r.design_rating||'-'}</td><td>${r.content_rating||'-'}</td><td>${r.experience_rating||'-'}</td><td>${esc(r.comment)}</td></tr>`).join('')||'<tr><td colspan="5">لا توجد تقييمات</td></tr>'}
  </tbody></table>`;
}

async function showAdmin(user){
  try{
    if(!await isAdmin()) throw new Error('هذا الحساب ليس مشرفًا');
    $('#loginView').hidden=true;
    $('#adminView').hidden=false;
    await loadData();
  }catch(error){
    await sb.auth.signOut();
    $('#loginMessage').textContent=error.message||'تعذر التحقق من صلاحية المشرف';
  }
}

$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  $('#loginMessage').textContent='جارٍ تسجيل الدخول...';
  const {data,error}=await sb.auth.signInWithPassword({email:$('#loginEmail').value.trim(),password:$('#loginPassword').value});
  if(error){$('#loginMessage').textContent='بيانات الدخول غير صحيحة';return}
  await showAdmin(data.user);
});

$('#logoutBtn').addEventListener('click',async()=>{await sb.auth.signOut();location.reload()});

document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');
  ['herbs','questions','ratings'].forEach(name=>$('#'+name+'Panel').hidden=name!==tab.dataset.tab);
}));

$('#addHerbBtn').addEventListener('click',()=>{
  $('#herbForm').reset();$('#herbId').value='';$('#dialogTitle').textContent='إضافة عشبة';$('#herbDialog').showModal();
});
$('#closeDialog').addEventListener('click',()=>$('#herbDialog').close());

$('#herbForm').addEventListener('submit',async e=>{
  e.preventEvent?.();
  e.preventDefault();
  const id=$('#herbId').value;
  const herb={name_ar:$('#name_ar').value.trim(),name_en:$('#name_en').value.trim(),scientific_name:$('#scientific_name').value.trim(),family:$('#family').value.trim(),category:$('#category').value.trim(),image_url:$('#image_url').value.trim(),description:$('#description').value.trim(),uses:$('#uses').value.trim(),safety_notes:$('#safety_notes').value.trim(),updated_at:new Date().toISOString()};
  const result=id?await sb.from('herbs').update(herb).eq('id',id):await sb.from('herbs').insert(herb);
  if(result.error){toast(result.error.message);return}
  $('#herbDialog').close();toast('تم حفظ العشبة');await loadData();
});

$('#herbsList').addEventListener('click',async e=>{
  const edit=e.target.closest('[data-edit-herb]');
  if(edit){const h=state.herbs.find(x=>x.id===edit.dataset.editHerb);if(!h)return;Object.keys(h).forEach(k=>{if($('#'+k))$('#'+k).value=h[k]||''});$('#herbId').value=h.id;$('#dialogTitle').textContent='تعديل عشبة';$('#herbDialog').showModal();}
  const del=e.target.closest('[data-delete-herb]');
  if(del&&confirm('هل تريد حذف هذه العشبة؟')){const r=await sb.from('herbs').delete().eq('id',del.dataset.deleteHerb);if(r.error)toast(r.error.message);else{toast('تم الحذف');await loadData()}}
});

$('#questionsList').addEventListener('click',async e=>{
  const btn=e.target.closest('[data-answer-btn]');
  if(!btn)return;
  const answer=$(`[data-answer="${btn.dataset.answerBtn}"]`).value.trim();
  const r=await sb.from('questions').update({answer,status:'answered'}).eq('id',btn.dataset.answerBtn);
  if(r.error)toast(r.error.message);else{toast('تم نشر الإجابة');await loadData()}
});

sb.auth.getSession().then(({data})=>{if(data.session)showAdmin(data.session.user)});
