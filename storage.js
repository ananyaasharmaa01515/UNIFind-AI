/* UNIFind server-backed data layer. Flask API + SQLite database. */
window.UniStore = (() => {
 const SESSION='unifind_session';
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 async function api(path, options={}){
   const response=await fetch(path,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});
   const data=await response.json().catch(()=>({}));
   if(!response.ok) throw new Error(data.error||'Server request failed. Make sure the Flask server is running.');
   return data;
 }
 async function register(data){const result=await api('/api/register',{method:'POST',body:JSON.stringify(data)});return result.user}
 async function login(regNo,password){const result=await api('/api/login',{method:'POST',body:JSON.stringify({regNo,password})});return result.user}
 function startSession(user){localStorage.setItem(SESSION,JSON.stringify(user))}
 function currentUser(){return read(SESSION,null)}
 async function logout(){try{await api('/api/logout',{method:'POST',body:'{}'})}catch(e){}localStorage.removeItem(SESSION);location.replace('welcome.html')}
 async function getItems(){return (await api('/api/items')).items}
 async function saveReport(item){await api('/api/items',{method:'POST',body:JSON.stringify(item)});return item}
 async function updateStatus(id,status){return api('/api/items/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})})}
 async function match(query,location){return api('/api/match',{method:'POST',body:JSON.stringify({query,location})})}
 async function uploadImage(file){const form=new FormData();form.append('image',file);const r=await fetch('/api/upload',{method:'POST',body:form,credentials:'same-origin'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Image upload failed');return d.url}
 return {register,login,startSession,currentUser,logout,getItems,saveReport,updateStatus,match,uploadImage};
})();
