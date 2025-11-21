// -----------------------
// UTILITY FUNCTIONS
// -----------------------
function generateAccountNumber() {
    let users = JSON.parse(localStorage.getItem("users")) || [];
    let num;
    do {
        num = '';
        for (let i = 0; i < 10; i++) num += Math.floor(Math.random() * 10);
    } while (users.find(u => u.accountNumber === num));
    return num;
}

function makeHistory(desc, balance) {
    return { time: new Date().toLocaleString(), desc, balance };
}

// -----------------------
// INITIAL USERS
// -----------------------
if (!localStorage.getItem("users")) {
    let users = [
        {
            username: "admin",
            password: "1234",
            balance: 500000,
            history: [ makeHistory("Account created (admin)", 500000) ],
            role: "admin",
            accountNumber: generateAccountNumber()
        }
    ];
    localStorage.setItem("users", JSON.stringify(users));
}

// -----------------------
// LOGIN
// -----------------------
function login() {
    let user = document.getElementById("loginUser").value.trim();
    let pin = document.getElementById("loginPin").value.trim();
    let users = JSON.parse(localStorage.getItem("users")) || [];
    let found = users.find(u => u.username === user && u.password === pin);
    if (!found) document.getElementById("loginError").innerHTML = "Invalid login details!";
    else {
        localStorage.setItem("activeUser", user);
        window.location.href = "dashboard.html";
    }
}

// -----------------------
// REGISTER
// -----------------------
function register() {
    let username = document.getElementById("regUser").value.trim();
    let pin = document.getElementById("regPass").value.trim();
    if (!username || !pin) {
        document.getElementById("regError").innerHTML = "Please fill all fields!";
        return;
    }
    let users = JSON.parse(localStorage.getItem("users")) || [];
    if (users.find(u => u.username === username)) {
        document.getElementById("regError").innerHTML = "Username exists!";
        return;
    }
    users.push({
        username,
        password: pin,
        balance: 0,
        history: [ makeHistory("Account created",0) ],
        role: "user",
        accountNumber: generateAccountNumber()
    });
    localStorage.setItem("users", JSON.stringify(users));
    window.location.href="index.html";
}

// -----------------------
// DASHBOARD LOAD
// -----------------------
function loadDashboard() {
    let username = localStorage.getItem("activeUser");
    if(!username) return window.location.href="index.html";
    let users = JSON.parse(localStorage.getItem("users")) || [];
    let me = users.find(u => u.username === username);
    if(!me) return window.location.href="index.html";

    document.getElementById("userName").textContent = me.username;
    document.getElementById("balance").textContent = "₦"+me.balance.toLocaleString();
    document.getElementById("cardNumber").textContent = "AC#: "+me.accountNumber;

    // Transaction History
    let hist = document.getElementById("history");
    hist.innerHTML = "<h3>Transaction History</h3>";
    me.history.forEach(h => {
        hist.innerHTML += `<div class="transaction">${h.time} - ${h.desc} - ₦${h.balance}</div>`;
    });

    // Chart
    renderChart(me.history);
}

// -----------------------
// DEPOSIT
// -----------------------
function depositMoney() {
    let amount = Number(document.getElementById("amount").value);
    if(amount <= 0) return alert("Invalid amount");

    let users = JSON.parse(localStorage.getItem("users")) || [];
    let me = users.find(u => u.username === localStorage.getItem("activeUser"));
    me.balance += amount;
    me.history.unshift(makeHistory(`Deposited ₦${amount.toLocaleString()}`, me.balance));
    localStorage.setItem("users", JSON.stringify(users));
    loadDashboard();
}

// -----------------------
// WITHDRAW
// -----------------------
function withdrawMoney() {
    let amount = Number(document.getElementById("amount").value);
    if(amount <= 0) return alert("Invalid amount");
    let users = JSON.parse(localStorage.getItem("users")) || [];
    let me = users.find(u => u.username === localStorage.getItem("activeUser"));
    if(amount > me.balance) return alert("Insufficient balance");

    me.balance -= amount;
    me.history.unshift(makeHistory(`Withdrew ₦${amount.toLocaleString()}`, me.balance));
    localStorage.setItem("users", JSON.stringify(users));
    loadDashboard();
}

// -----------------------
// SEND MONEY
// -----------------------
function sendMoney() {
    let receiverAcc = document.getElementById("receiver").value.trim();
    let amount = Number(document.getElementById("amount").value);
    if(amount <= 0) return alert("Invalid amount");

    let users = JSON.parse(localStorage.getItem("users")) || [];
    let me = users.find(u => u.username === localStorage.getItem("activeUser"));
    let rec = users.find(u => u.accountNumber === receiverAcc || u.username === receiverAcc);

    if(!rec) return alert("Receiver not found");
    if(rec.username === me.username) return alert("Cannot send to yourself");
    if(amount > me.balance) return alert("Insufficient balance");

    me.balance -= amount;
    rec.balance += amount;

    const now = new Date().toLocaleString();
    me.history.unshift({ time: now, desc: `Sent ₦${amount.toLocaleString()} to ${rec.username}`, balance: me.balance });
    rec.history.unshift({ time: now, desc: `Received ₦${amount.toLocaleString()} from ${me.username}`, balance: rec.balance });

    localStorage.setItem("users", JSON.stringify(users));
    loadDashboard();
}

// -----------------------
// PROFILE & NAVIGATION
// -----------------------
function gotoProfile(){ window.location.href="profile.html"; }
function logout(){ localStorage.removeItem("activeUser"); window.location.href="index.html"; }
function toggleTheme(){ document.body.classList.toggle("dark"); }

// -----------------------
// PDF EXPORT
// -----------------------
function exportPDF(){
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const users = JSON.parse(localStorage.getItem("users")) || [];
    const user = users.find(u => u.username === localStorage.getItem("activeUser"));

    doc.setFontSize(16); doc.text(`Bank Statement`,14,20);
    doc.setFontSize(12);
    doc.text(`Account Holder: ${user.username}`,14,30);
    doc.text(`Account Number: ${user.accountNumber}`,14,38);
    doc.text(`Balance: ₦${user.balance.toLocaleString()}`,14,46);
    doc.text(`Transactions:`,14,54);

    let y=60;
    user.history.slice().reverse().forEach(h=>{
        const line = `${h.time} - ${h.desc} - ₦${h.balance}`;
        doc.text(line,14,y);
        y+=8; if(y>280){ doc.addPage(); y=20; }
    });

    doc.save(`${user.username}_statement.pdf`);
}

// -----------------------
// CHART
// -----------------------
function renderChart(transactions){
    const ctx=document.getElementById('transChart').getContext('2d');
    const labels=transactions.slice(-10).map(t=>t.time).reverse();
    const data=transactions.slice(-10).map(t=>t.balance).reverse();

    if(window.myChart) window.myChart.destroy(); // destroy old chart if exists

    window.myChart = new Chart(ctx,{
        type:'line',
        data:{
            labels:labels,
            datasets:[{
                label:'Balance Over Time',
                data:data,
                borderColor:'rgba(0,65,194,1)',
                backgroundColor:'rgba(0,65,194,0.2)',
                tension:0.3,
                fill:true,
            }]
        },
        options:{
            responsive:true,
            plugins:{legend:{display:false}},
            scales:{
                x:{title:{display:true,text:'Time'}},
                y:{title:{display:true,text:'Balance (₦)'}}
            }
        }
    });
}
