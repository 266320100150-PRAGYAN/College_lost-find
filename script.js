var campusFindAuthResolve;
window.campusFindAuth = {
    user: null,
    ready: new Promise(function (resolve) { campusFindAuthResolve = resolve; })
};

function requireSignIn(action) {
    window.campusFindAuth.ready.then(function () {
        if (window.campusFindAuth.user) action();
        else location.href = 'login.html';
    });
}

if(document.getElementById("reportForm")){
var storageKey = 'lostfound-v1';
var categories = ['Electronics', 'ID / Cards', 'Books', 'Keys', 'Bags', 'Clothing', 'Other'];
var db = {items: [], claims: []};
var photoData = '';
var claimItemId = '';
var photoLoading = false;
var messageTimer;

function get(id) {
    return document.getElementById(id);
}

try {
    var saved = localStorage.getItem(storageKey);
    if (saved) db = JSON.parse(saved);
} catch (error) {
    console.log('Could not load saved reports');
}

function saveData() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(db));
        return true;
    } catch (error) {
        alert('Unable to save data. Browser storage may be full or blocked.');
        return false;
    }
}

function message(text) {
    get('toast').textContent = text;
    get('toast').classList.add('show');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(function () {
        get('toast').classList.remove('show');
    }, 3000);
}

function showView(name) {
    var sections = document.querySelectorAll('.view');
    var buttons = document.querySelectorAll('nav button');
    var menu = get('headerMenu');
    var menuToggle = get('menuToggle');
    for (var i = 0; i < sections.length; i++) {
        sections[i].classList.toggle('active', sections[i].id === name);
    }
    for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('active', buttons[i].dataset.view === name);
    }
    menu.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open menu');
}

get('menuToggle').onclick = function () {
    var isOpen = get('headerMenu').classList.toggle('open');
    this.setAttribute('aria-expanded', String(isOpen));
    this.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
};

var navButtons = document.querySelectorAll('nav button');
for (var i = 0; i < navButtons.length; i++) {
    navButtons[i].onclick = function () {
            var view = this.dataset.view;
            if (view === 'report' || view === 'claims') {
                requireSignIn(function () { showView(view); });
            } else showView(view);
    };
}
for (var i = 0; i < categories.length; i++) {
    get('category').add(new Option(categories[i], categories[i]));
    get('fCategory').add(new Option(categories[i], categories[i]));
}
var now = new Date();
var today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
get('date').value = today;
get('date').max = today;
get('type').onchange = function () {
    get('secretRow').hidden = this.value !== 'found';
};

// Resize the selected photo before saving it.
get('photo').onchange = function () {
    var file = this.files[0];
    photoData = '';
    get('preview').hidden = true;
    photoLoading = false;
    if (!file) return;
    photoLoading = true;
    var reader = new FileReader();
    reader.onload = function () {
        var img = new Image();
        img.onload = function () {
            if (get('photo').files[0] !== file) return;
            var canvas = document.createElement('canvas');
            var scale = Math.min(1, 600 / Math.max(img.width, img.height));
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            photoData = canvas.toDataURL('image/jpeg', 0.7);
            get('preview').src = photoData;
            get('preview').hidden = false;
            photoLoading = false;
        };
        img.onerror = failed;
        img.src = reader.result;
    };
    function failed() {
        if (get('photo').files[0] !== file) return;
        photoLoading = false;
        get('photo').value = '';
        message('Please select a valid image.');
    }
    reader.onerror = failed;
    reader.readAsDataURL(file);
};

get('reportForm').onsubmit = function (event) {
    event.preventDefault();
    if (!window.campusFindAuth.user) {
        requireSignIn(function () { get('reportForm').requestSubmit(); });
        return;
    }
    if (photoLoading) {
        message('Please wait for the photo to load.');
        return;
    }
    var f = this.elements;
    var item = {
        id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
        type: f.type.value, name: f.name.value.trim(),
        category: f.category.value, place: f.place.value.trim(),
        date: f.date.value, description: f.description.value.trim(),
        secret: f.type.value === 'found' ? f.secret.value.trim() : '',
        reporter: f.reporter.value.trim(), contact: f.contact.value.trim(),
        photo: photoData, status: 'open'
    };
    db.items.unshift(item);
    if (!saveData()) { db.items.shift(); return; }
    var notice = 'Report saved';
    for (var i = 1; i < db.items.length; i++) {
        var other = db.items[i];
        if (other.type !== item.type && other.status === 'open' && other.category === item.category) {
            notice = 'Saved. Possible match: ' + other.name + ' at ' + other.place;
            break;
        }
    }
    this.reset();
    get('date').value = today;
    get('secretRow').hidden = true;
    get('preview').hidden = true;
    photoData = '';
    renderAll();
    showView('browse');
    message(notice);
};

// Create elements using textContent so user input is not treated as HTML.
function addElement(parent, tag, text, className) {
    var element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
}
function findItem(id) {
    for (var i = 0; i < db.items.length; i++) {
        if (db.items[i].id === id) return db.items[i];
    }
}
function renderItems() {
    var list = get('items');
    list.textContent = '';
    var search = get('search').value.toLowerCase().trim();
    var type = get('fType').value;
    var category = get('fCategory').value;
    var status = get('fStatus').value;
    var lost = 0, found = 0, returned = 0;
    var ordered = db.items.slice().sort(function(a,b){ return get("sort").value === "old" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date); });
    for (var i = 0; i < ordered.length; i++) {
        var item = ordered[i];
        if (item.status === 'returned') returned++;
        else if (item.type === 'lost') lost++;
        else found++;
        var text = (item.name + ' ' + item.place + ' ' + item.description).toLowerCase();
        if (text.indexOf(search) === -1) continue;
        if (type && item.type !== type) continue;
        if (category && item.category !== category) continue;
        if (status && item.status !== status) continue;
        var card = addElement(list, 'article', '', 'card');
        if (item.photo) {
            var img = addElement(card, 'img', '');
            img.src = item.photo;
            img.alt = item.name;
        } else addElement(card, 'div', 'No photo', 'noimg');
        var body = addElement(card, 'div', '', 'body');
        var label = item.status === 'returned' ? 'returned' : item.type;
        addElement(body, 'span', label.toUpperCase(), 'tag ' + label);
        addElement(body, 'h3', item.name);
        addElement(body, 'p', item.category + ' · ' + item.place + ' · ' + item.date, 'meta');
        addElement(body, 'p', item.description);
        if (item.type === 'lost') addElement(body, 'p', 'Contact: ' + item.reporter + ', ' + item.contact, 'meta');
        if (item.status === 'open') {
            if (item.type === 'found') {
                var button = addElement(body, 'button', 'Claim this item', 'primary');
                button.dataset.claim = item.id;
            } else {
                var button = addElement(body, 'button', 'Mark as recovered');
                button.dataset.resolve = item.id;
            }
        }
    }
    get('resultCount').textContent = list.children.length + ' reports';
    if (!list.children.length) addElement(list, 'p', 'No items match. Change the filters or report an item.');
    get('stats').textContent = '';
    addStat('Open lost', lost);
    addStat('Open found', found);
    addStat('Returned', returned);
}
function addStat(label, count) {
    var box = addElement(get('stats'), 'div', '');
    addElement(box, 'b', count);
    box.appendChild(document.createTextNode(label));
}
get('search').oninput = renderItems;
get('fType').onchange = renderItems;
get('fCategory').onchange = renderItems;
get('fStatus').onchange = renderItems;

function renderClaims() {
    var list = get('claimList');
    list.textContent = '';
    var pending = 0;
    for (var i = 0; i < db.claims.length; i++) {
        var claim = db.claims[i];
        var item = findItem(claim.itemId);
        if (!item) continue;
        var box = addElement(list, 'div', '', 'claim');
        addElement(box, 'b', item.name + ' · ' + claim.status.toUpperCase());
        addElement(box, 'p', 'Claimant: ' + claim.name + ', ' + claim.contact);
        addElement(box, 'p', 'Proof: ' + claim.proof);
        addElement(box, 'p', 'Hidden detail: ' + (item.secret || 'not given'));
        addElement(box, 'p', 'Finder: ' + item.reporter + ', ' + item.contact);
        if (claim.status === 'pending') {
            pending++;
            var row = addElement(box, 'div', '', 'row');
            addElement(row, 'button', 'Reject').dataset.reject = claim.id;
            addElement(row, 'button', 'Approve', 'primary').dataset.approve = claim.id;
        }
    }
    get('pendingCount').textContent = pending ? '(' + pending + ')' : '';
    if (!list.children.length) addElement(list, 'p', 'No claims yet.');
}
function renderAll() {
    renderItems();
    renderClaims();
}

document.addEventListener('click', function (event) {
    var button = event.target;
    if (button.dataset.claim) {
        requireSignIn(function () {
            claimItemId = button.dataset.claim;
            get('claimTitle').textContent = 'Claim: ' + findItem(claimItemId).name;
            get('claimForm').reset();
            get('claimDialog').showModal();
        });
    } else if (button.dataset.resolve) {
        requireSignIn(function () {
            var item = findItem(button.dataset.resolve);
            item.status = 'returned';
            if (!saveData()) item.status = 'open';
            renderAll();
        });
    } else if (button.dataset.approve || button.dataset.reject) {
        requireSignIn(function () { handleClaimDecision(button); });
    }
});

function handleClaimDecision(button) {
        var previous = JSON.stringify(db);
        for (var i = 0; i < db.claims.length; i++) {
            var claim = db.claims[i];
            if (claim.status !== 'pending') continue;
            if (claim.id === button.dataset.approve) {
                claim.status = 'approved';
                findItem(claim.itemId).status = 'returned';
                for (var j = 0; j < db.claims.length; j++) {
                    var other = db.claims[j];
                    if (other.itemId === claim.itemId && other.status === 'pending') other.status = 'rejected';
                }
                break;
            }
            if (claim.id === button.dataset.reject) {
                claim.status = 'rejected';
                break;
            }
        }
        if (!saveData()) db = JSON.parse(previous);
        renderAll();
}
get('cancelClaim').onclick = function () { get('claimDialog').close(); };
get('claimForm').onsubmit = function (event) {
    event.preventDefault();
    if (!window.campusFindAuth.user) {
        requireSignIn(function () { get('claimForm').requestSubmit(); });
        return;
    }
    var f = this.elements;
    db.claims.unshift({
        id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
        itemId: claimItemId, name: f.name.value.trim(),
        contact: f.contact.value.trim(), proof: f.proof.value.trim(), status: 'pending'
    });
    if (!saveData()) { db.claims.shift(); return; }
    get('claimDialog').close();
    renderAll();
    message('Claim sent to the claim desk');
};

// Example reports for the first visit.
if (!saved && !db.items.length) {
    db.items = [
        {id: 'demo1', type: 'found', name: 'Black calculator', category: 'Electronics', place: 'Block A, Room 204', date: today, description: 'Scientific calculator left on a desk.', secret: 'Initials RK on the back', reporter: 'Demo finder', contact: 'demo@example.com', photo: '', status: 'open'},
        {id: 'demo2', type: 'lost', name: 'Blue water bottle', category: 'Other', place: 'Library', date: today, description: 'Steel bottle with a mountain sticker.', secret: '', reporter: 'Demo student', contact: 'demo@example.com', photo: '', status: 'open'}
    ];
    saveData();
}
renderAll();
get('quickReport').onclick = function(){ requireSignIn(function () { showView('report'); }); };
get('sort').onchange = renderItems;
get('clearFilters').onclick = function(){ ['search','fType','fCategory','fStatus'].forEach(function(id){get(id).value='';}); renderItems(); };

}
(async function(){
const firebaseConfig = {
    apiKey: 'AIzaSyD5_U3eXGKfu06C3_H6G99RchTJSSrHODo',
    authDomain: 'campus-find-and-lost.firebaseapp.com',
    projectId: 'campus-find-and-lost',
    storageBucket: 'campus-find-and-lost.firebasestorage.app',
    messagingSenderId: '847064439756',
    appId: '1:847064439756:web:2a7325da6071287968db69',
    measurementId: 'G-ZXE0JWWTDR'
};
const el=id=>document.getElementById(id), login=el('googleLogin'), account=el('accountButton'), status=el('authStatus'), form=el('emailAuth');
const tell=t=>{if(status)status.textContent=t;};
const unavailable=()=>tell('Add your Firebase configuration in script.js to enable authentication.');
if(account)account.onclick=()=>location.href='login.html';
if(login)login.onclick=unavailable;
if(form)form.onsubmit=e=>{e.preventDefault();unavailable();};
if(el('resetPassword'))el('resetPassword').onclick=unavailable;
if(el('togglePassword'))el('togglePassword').onclick=()=>{const p=el('password');p.type=p.type==='password'?'text':'password';el('togglePassword').textContent=p.type==='password'?'Show':'Hide';};
if(!Object.values(firebaseConfig).every(Boolean)) {
    campusFindAuthResolve(null);
    return;
}
try{
const {initializeApp}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
const {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,
    signOut,createUserWithEmailAndPassword,signInWithEmailAndPassword,
    updateProfile,sendPasswordResetEmail}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
const auth=getAuth(initializeApp(firebaseConfig));
async function run(button,fn){button.disabled=true;tell('Please wait…');try{await fn();}catch(e){tell(e.message);}finally{button.disabled=false;}}
if(login)login.onclick=()=>run(login,async()=>{await signInWithPopup(auth,new GoogleAuthProvider());location.href='index.html';});
if(form)form.onsubmit=e=>{e.preventDefault();run(form.querySelector('[type=submit]'),async()=>{const email=el('email').value.trim(), password=el('password').value;if(document.body.dataset.mode==='signup'){const result=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(result.user,{displayName:el('fullName').value.trim()});}else await signInWithEmailAndPassword(auth,email,password);location.href='index.html';});};
if(el('resetPassword'))el('resetPassword').onclick=()=>{if(!el('email').checkValidity()){el('email').reportValidity();return;}run(el('resetPassword'),async()=>{await sendPasswordResetEmail(auth,el('email').value.trim());tell('If an account exists, check your inbox for a reset link.');});};
onAuthStateChanged(auth,user=>{window.campusFindAuth.user=user;campusFindAuthResolve(user);if(!account)return;const accountName=el('accountName');accountName.textContent=user?(user.displayName||user.email):'';accountName.hidden=!user;el('signupLink').hidden=!!user;const avatar=el('avatar');avatar.onerror=()=>{avatar.onerror=null;avatar.src='avatar.svg';};avatar.src=user?.photoURL||'avatar.svg';account.textContent=user?'Sign out':'Sign in';account.onclick=async()=>{if(user){try{await signOut(auth);}catch(e){alert(e.message);}}else location.href='login.html';};});
}catch(e){campusFindAuthResolve(null);tell('Unable to initialize authentication: '+e.message);}
})();
