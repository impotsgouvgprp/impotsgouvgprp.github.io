let currentUser = null;
let currentCompany = null;
let isAuthenticated = false;

const ADMIN_PASSWORD = 'orftkpxuiuiausayhnolunizayfavxuvoxmrcyidjycknbzaymtztevzspsmwyntepvduhpkuc';

let taxBrackets = {
    bracket1: { min: 0, max: 50000, rate: 0 },
    bracket2: { min: 50000, max: 75000, rate: 11 },
    bracket3: { min: 75000, max: 100000, rate: 30 },
    bracket4: { min: 100000, max: 150000, rate: 41 }
};

let dividendsTaxRate = 20;
let discordWebhookUrl = '';
let discordEnabled = false;

const loginScreen = document.getElementById('login-screen');
const adminScreen = document.getElementById('admin-screen');
const companyScreen = document.getElementById('company-screen');
const loginForm = document.getElementById('login-form');
const navUser = document.getElementById('nav-user');
const navLogout = document.getElementById('nav-logout');
const loginError = document.getElementById('login-error');
const themeToggle = document.getElementById('theme-toggle');

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
    checkStoredAuth();
});


function initializeApp() {
    navUser.style.display = 'none';
    
    setupCompanyTabs();
    initializeTheme();
}

function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    if (themeToggle) {
        if (theme === 'dark') {
            themeToggle.classList.add('active');
        } else {
            themeToggle.classList.remove('active');
        }
    }
}

function setupCompanyTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`tab-${targetTab}`).classList.add('active');
        });
    });
}

function setupEventListeners() {
    loginForm.addEventListener('submit', handleLogin);
    
    navLogout.addEventListener('click', logout);
    themeToggle.addEventListener('click', toggleTheme);
    
    document.getElementById('generate-siret-btn').addEventListener('click', handleGenerateSiret);
    document.getElementById('reset-declarations-btn').addEventListener('click', handleResetDeclarations);
    document.getElementById('export-all-data-btn').addEventListener('click', handleExportData);
    document.getElementById('export-company-data-btn').addEventListener('click', handleExportSelectedCompany);
    document.getElementById('company-select').addEventListener('change', handleCompanySelectChange);
    document.getElementById('suspend-company-btn').addEventListener('click', handleSuspendCompany);
    document.getElementById('unsuspend-company-btn').addEventListener('click', handleUnsuspendCompany);
    document.getElementById('suspend-company-select').addEventListener('change', handleSuspendCompanySelectChange);
    document.getElementById('clear-company-btn').addEventListener('click', handleClearCompany);
    document.getElementById('clear-company-select').addEventListener('change', handleClearCompanySelectChange);
    document.getElementById('change-password-btn').addEventListener('click', handleChangePassword);
    document.getElementById('password-company-select').addEventListener('change', handlePasswordCompanySelectChange);
    document.getElementById('new-password-input').addEventListener('input', handlePasswordInputChange);
    document.getElementById('save-tax-rates-btn').addEventListener('click', handleSaveTaxRates);
    document.getElementById('save-discord-config-btn').addEventListener('click', handleSaveDiscordConfig);
    document.getElementById('test-discord-btn').addEventListener('click', handleTestDiscord);
    
    document.getElementById('add-employee-btn').addEventListener('click', toggleEmployeeForm);
    document.getElementById('cancel-employee-btn').addEventListener('click', cancelEmployeeForm);
    document.getElementById('employee-form').addEventListener('submit', handleAddEmployee);
    document.getElementById('declaration-checkbox').addEventListener('change', handleDeclarationCheckbox);
    document.getElementById('validate-declaration-btn').addEventListener('click', handleValidateDeclaration);
    document.getElementById('export-company-btn').addEventListener('click', handleExportCompany);
}

function checkStoredAuth() {
    const storedAuth = localStorage.getItem('impots_auth');
    if (storedAuth) {
        try {
            const authData = JSON.parse(storedAuth);
            currentUser = authData.user;
            currentCompany = authData.companyId;
            isAuthenticated = true;
            
            console.log('✅ Auth stockée trouvée:', authData);
            
            if (authData.user.role === 'admin') {
                showAdminScreen();
            } else if (authData.user.role === 'company') {
                showCompanyScreen(authData.companyId);
            }
        } catch (error) {
            console.error('❌ Erreur lors du parsing de l\'auth stockée:', error);
            localStorage.removeItem('impots_auth');
            showLoginScreen();
        }
    } else {
        console.log('ℹ️ Aucune auth stockée, affichage login');
        showLoginScreen();
    }
}


async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    
    if (!email || !password) {
        showNotification('Veuillez remplir tous les champs', 'error');
        return;
    }
    
    try {
        showLoading(true);
        const success = await checkUserRole(email, password);
        
        if (success) {
            loginError.style.display = 'none';
            loginError.textContent = '';
            showNotification('Connexion réussie !', 'success');
        } else {
            loginError.textContent = 'Email/SIRET ou mot de passe incorrect';
            loginError.style.display = 'block';
            showNotification('Identifiants incorrects', 'error');
        }
    } catch (error) {
        console.error('❌ Erreur de connexion:', error);
        loginError.textContent = 'Erreur de connexion: ' + error.message;
        loginError.style.display = 'block';
        showNotification('Erreur de connexion', 'error');
    } finally {
        showLoading(false);
    }
}

async function checkUserRole(email, password) {
    try {
        console.log('🔍 Vérification du rôle pour:', email);
        
        if (email === 'admin@impots.com' && password === ADMIN_PASSWORD) {
            console.log('👑 Utilisateur admin détecté');
            currentUser = { email: email, role: 'admin' };
            isAuthenticated = true;
            localStorage.setItem('impots_auth', JSON.stringify({ user: currentUser }));
            showAdminScreen();
            return true;
        }
        
        const companiesRef = db.ref('companies');
        const snapshot = await companiesRef.once('value');
        
        if (snapshot.exists()) {
            const companies = snapshot.val();
            
            for (const [companyId, company] of Object.entries(companies)) {
                if (company.email === email && company.password === password) {
                    console.log('🏢 Entreprise trouvée:', company.name);
                    currentUser = { email: email, role: 'company' };
                    currentCompany = companyId;
                    isAuthenticated = true;
                    localStorage.setItem('impots_auth', JSON.stringify({ 
                        user: currentUser, 
                        companyId: companyId 
                    }));
                    showCompanyScreen(companyId);
                    return true;
                }
            }
        }
        
        return false;
        
    } catch (error) {
        console.error('❌ Erreur lors de la vérification du rôle:', error);
        throw error;
    }
}

function showLoginScreen() {
    hideAllScreens();
    loginScreen.classList.add('active');
    navUser.style.display = 'none';
    document.body.style.background = 'var(--bg-gradient)';
}

function showAdminScreen() {
    hideAllScreens();
    adminScreen.classList.add('active');
    navUser.style.display = 'flex';
    document.getElementById('user-info').textContent = `👑 ${currentUser.email}`;
    document.body.style.background = 'var(--bg-secondary)';
    
    loadCompanies();
    loadDeclarationsRegistry();
    loadTaxRates();
    loadDiscordConfig();
}

async function showCompanyScreen(companyId) {
    hideAllScreens();
    companyScreen.classList.add('active');
    navUser.style.display = 'flex';
    document.body.style.background = 'var(--bg-secondary)';
    
    await loadCompanyData(companyId);
    loadEmployees(companyId);
    loadDeclarationStatus(companyId);
    checkCompanySuspension(companyId);
    
    const companyName = document.getElementById('company-name-header').textContent;
    document.getElementById('user-info').textContent = `🏢 ${companyName}`;
}

function hideAllScreens() {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
}

function logout() {
    localStorage.removeItem('impots_auth');
    currentUser = null;
    currentCompany = null;
    isAuthenticated = false;
    showLoginScreen();
    showNotification('Déconnexion réussie', 'info');
}

function generateSIRET() {
    const siren = Math.floor(Math.random() * 900000000) + 100000000;
    const nic = Math.floor(Math.random() * 90000) + 10000;
    
    const sirenStr = siren.toString();
    const nicStr = nic.toString();
    
    return `${sirenStr.substring(0, 3)} ${sirenStr.substring(3, 6)} ${sirenStr.substring(6, 9)} ${nicStr}`;
}

function generatePassword() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let password = '';
    for (let i = 0; i < 8; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}

function calculateTaxeSalaire(salaireAnnuel) {
    let taxe = 0;
    
    salaireAnnuel = Math.min(salaireAnnuel, 150000);
    
    if (salaireAnnuel > taxBrackets.bracket1.min) {
        taxe += (Math.min(salaireAnnuel, taxBrackets.bracket1.max) - taxBrackets.bracket1.min) * (taxBrackets.bracket1.rate / 100);
    }
    
    if (salaireAnnuel > taxBrackets.bracket2.min) {
        taxe += (Math.min(salaireAnnuel, taxBrackets.bracket2.max) - taxBrackets.bracket2.min) * (taxBrackets.bracket2.rate / 100);
    }
    
    if (salaireAnnuel > taxBrackets.bracket3.min) {
        taxe += (Math.min(salaireAnnuel, taxBrackets.bracket3.max) - taxBrackets.bracket3.min) * (taxBrackets.bracket3.rate / 100);
    }
    
    if (salaireAnnuel > taxBrackets.bracket4.min) {
        taxe += (Math.min(salaireAnnuel, taxBrackets.bracket4.max) - taxBrackets.bracket4.min) * (taxBrackets.bracket4.rate / 100);
    }
    
    return Math.round(taxe * 100) / 100;
}

function calculateTaxeDividendes(dividendes) {
    return Math.round(dividendes * (dividendsTaxRate / 100) * 100) / 100;
}

async function loadCompanies() {
    try {
        const companiesRef = db.ref('companies');
        const snapshot = await companiesRef.once('value');
        const companiesContainer = document.getElementById('companies-container');
        const companiesCount = document.getElementById('companies-count');
        
        companiesContainer.innerHTML = '';
        let count = 0;
        
        const companySelect = document.getElementById('company-select');
        const suspendCompanySelect = document.getElementById('suspend-company-select');
        const clearCompanySelect = document.getElementById('clear-company-select');
        const passwordCompanySelect = document.getElementById('password-company-select');
        companySelect.innerHTML = '<option value="">Sélectionner une entreprise</option>';
        suspendCompanySelect.innerHTML = '<option value="">Sélectionner une entreprise</option>';
        clearCompanySelect.innerHTML = '<option value="">Sélectionner une entreprise à vider</option>';
        passwordCompanySelect.innerHTML = '<option value="">Sélectionner une entreprise</option>';
        
        if (snapshot.exists()) {
            const companies = snapshot.val();
            
            for (const [companyId, company] of Object.entries(companies)) {
                count++;
                const companyCard = document.createElement('div');
                companyCard.className = 'company-card';
                companyCard.innerHTML = `
                    <div>
                        <h4>${company.name}</h4>
                        <p><strong>SIRET:</strong> ${company.siret}</p>
                        <p><strong>Mot de passe:</strong> ${company.password}</p>
                        <p><strong>Créée le:</strong> ${new Date(company.createdAt).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <div>
                        <button class="btn-danger" onclick="deleteCompany('${companyId}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                `;
                companiesContainer.appendChild(companyCard);
                
                const option = document.createElement('option');
                option.value = companyId;
                option.textContent = `${company.name} (${company.siret})`;
                companySelect.appendChild(option);
                
                const suspendOption = document.createElement('option');
                suspendOption.value = companyId;
                suspendOption.textContent = `${company.name} (${company.siret})`;
                suspendCompanySelect.appendChild(suspendOption);
                
                const clearOption = document.createElement('option');
                clearOption.value = companyId;
                clearOption.textContent = `${company.name} (${company.siret})`;
                clearCompanySelect.appendChild(clearOption);
                
                const passwordOption = document.createElement('option');
                passwordOption.value = companyId;
                passwordOption.textContent = `${company.name} (${company.siret})`;
                passwordCompanySelect.appendChild(passwordOption);
            }
        }
        
        companiesCount.textContent = count;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des entreprises:', error);
        showNotification('Erreur lors du chargement des entreprises', 'error');
    }
}

async function loadCompanyData(companyId) {
    try {
        const companyRef = db.ref(`companies/${companyId}`);
        const snapshot = await companyRef.once('value');
        
        if (snapshot.exists()) {
            const company = snapshot.val();
            document.getElementById('company-name-header').textContent = company.name;
            document.getElementById('company-siret').textContent = company.siret;
        }
    } catch (error) {
        console.error('❌ Erreur lors du chargement des données de l\'entreprise:', error);
        showNotification('Erreur lors du chargement des données', 'error');
    }
}

async function loadEmployees(companyId) {
    try {
        await loadTaxRates();
        
        const employeesRef = db.ref('employees');
        const snapshot = await employeesRef.once('value');
        const tableBody = document.getElementById('employees-table-body');
        const employeesCount = document.getElementById('employees-count');
        
        tableBody.innerHTML = '';
        
        let totalSalary = 0;
        let totalTax = 0;
        let totalDividends = 0;
        let totalDividendTax = 0;
        let count = 0;
        
        if (snapshot.exists()) {
            const employees = snapshot.val();
            
            for (const [employeeId, employee] of Object.entries(employees)) {
                if (employee.companyId === companyId) {
                    count++;
                    const salaireAnnuel = employee.weeklySalary;
                    const taxeSalaire = calculateTaxeSalaire(salaireAnnuel);
                    const dividendsAndBonuses = employee.dividends + employee.bonuses;
                    const taxeDividendes = calculateTaxeDividendes(dividendsAndBonuses);
                    const totalTaxes = taxeSalaire + taxeDividendes;
                    
                    totalSalary += salaireAnnuel;
                    totalTax += taxeSalaire;
                    totalDividends += dividendsAndBonuses;
                    totalDividendTax += taxeDividendes;
                    
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td><strong>${employee.name}</strong></td>
                        <td>${employee.grade}</td>
                        <td>
                            <input type="number" class="salary-input" value="${salaireAnnuel}" 
                                   min="0" max="150000" step="0.01" 
                                   onchange="updateEmployeeSalary('${employeeId}', this.value)">
                        </td>
                        <td><span class="tax-amount">${taxeSalaire.toLocaleString('fr-FR')}€</span></td>
                        <td>
                            <input type="number" class="dividends-input" value="${dividendsAndBonuses}" 
                                   min="0" step="0.01" 
                                   onchange="updateEmployeeDividends('${employeeId}', this.value)">
                        </td>
                        <td><span class="tax-amount">${taxeDividendes.toLocaleString('fr-FR')}€</span></td>
                        <td><strong class="total-tax">${totalTaxes.toLocaleString('fr-FR')}€</strong></td>
                        <td class="actions-cell">
                            <button class="btn-danger" onclick="deleteEmployee('${employeeId}')">
                                <i class="fas fa-trash"></i>
                            </button>
                        </td>
                    `;
                    tableBody.appendChild(row);
                }
            }
        }
        
        document.getElementById('total-salary').textContent = `${totalSalary.toLocaleString('fr-FR')}€`;
        document.getElementById('total-tax').textContent = `${(totalTax + totalDividendTax).toLocaleString('fr-FR')}€`;
        document.getElementById('total-dividends').textContent = `${totalDividends.toLocaleString('fr-FR')}€`;
        document.getElementById('employees-count').textContent = count;
        
        document.getElementById('declaration-total-salary').textContent = `${totalSalary.toLocaleString('fr-FR')}€`;
        document.getElementById('declaration-total-tax').textContent = `${(totalTax + totalDividendTax).toLocaleString('fr-FR')}€`;
        document.getElementById('declaration-total-dividends').textContent = `${totalDividends.toLocaleString('fr-FR')}€`;
        document.getElementById('employee-count').value = count;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des employés:', error);
        showNotification('Erreur lors du chargement des employés', 'error');
    }
}

async function loadDeclarationStatus(companyId) {
    try {
        const declarationsRef = db.ref('declarations');
        const snapshot = await declarationsRef.once('value');
        const declarationInfo = document.getElementById('declaration-info');
        
        declarationInfo.innerHTML = '';
        
        if (snapshot.exists()) {
            const declarations = snapshot.val();
            let companyDeclarations = [];
            
            for (const [declarationId, declaration] of Object.entries(declarations)) {
                if (declaration.companyId === companyId) {
                    companyDeclarations.push({ id: declarationId, ...declaration });
                }
            }
            
            companyDeclarations.sort((a, b) => b.validatedAt - a.validatedAt);
            
            if (companyDeclarations.length > 0) {
                const latestDeclaration = companyDeclarations[0];
                
                declarationInfo.innerHTML = `
                    <div class="declaration-card">
                        <div class="card-header">
                            <h3><i class="fas fa-check-circle"></i> Dernière Déclaration</h3>
                            <div class="card-stats">${latestDeclaration.week}</div>
                        </div>
                        <div class="card-content">
                            <div class="declaration-summary">
                                <div class="summary-item">
                                    <span class="summary-label">Date:</span>
                                    <span class="summary-value">${new Date(latestDeclaration.validatedAt).toLocaleDateString('fr-FR')}</span>
                                </div>
                                <div class="summary-item">
                                    <span class="summary-label">Chiffre d'affaires:</span>
                                    <span class="summary-value">${latestDeclaration.turnover.toLocaleString('fr-FR')}€</span>
                                </div>
                                <div class="summary-item">
                                    <span class="summary-label">Bénéfices:</span>
                                    <span class="summary-value">${latestDeclaration.profits.toLocaleString('fr-FR')}€</span>
                                </div>
                                <div class="summary-item">
                                    <span class="summary-label">Nombre d'employés:</span>
                                    <span class="summary-value">${latestDeclaration.employeeCount}</span>
                                </div>
                                <div class="summary-item">
                                    <span class="summary-label">Total Taxes:</span>
                                    <span class="summary-value tax-highlight">${latestDeclaration.totalTaxes?.toLocaleString('fr-FR') || 'N/A'}€</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                
                if (companyDeclarations.length > 1) {
                    declarationInfo.innerHTML += `
                        <div class="declaration-card">
                            <div class="card-header">
                                <h3><i class="fas fa-history"></i> Historique des Déclarations</h3>
                                <div class="card-stats">${companyDeclarations.length} déclarations</div>
                            </div>
                            <div class="card-content">
                                <div class="history-timeline">
                    `;
                    
                    companyDeclarations.forEach((declaration, index) => {
                        const isLatest = index === 0;
                        declarationInfo.innerHTML += `
                            <div class="history-item ${isLatest ? 'latest' : ''}">
                                <div class="history-header">
                                    <span class="week-badge">${declaration.week}</span>
                                    <span class="date-badge">${new Date(declaration.validatedAt).toLocaleDateString('fr-FR')}</span>
                                </div>
                                <div class="history-details">
                                    <div class="detail-item">
                                        <span class="detail-label">CA:</span>
                                        <span class="detail-value">${declaration.turnover.toLocaleString('fr-FR')}€</span>
                                    </div>
                                    <div class="detail-item">
                                        <span class="detail-label">Bénéfices:</span>
                                        <span class="detail-value">${declaration.profits.toLocaleString('fr-FR')}€</span>
                                    </div>
                                    <div class="detail-item">
                                        <span class="detail-label">Employés:</span>
                                        <span class="detail-value">${declaration.employeeCount}</span>
                                    </div>
                                    <div class="detail-item">
                                        <span class="detail-label">Taxes:</span>
                                        <span class="detail-value tax-highlight">${declaration.totalTaxes?.toLocaleString('fr-FR') || 'N/A'}€</span>
                                    </div>
                                </div>
                                <div class="employees-details">
                                    <h4><i class="fas fa-users"></i> Détails des employés</h4>
                                    <div class="employees-list">
                        `;
                        
                        if (declaration.employees && Object.keys(declaration.employees).length > 0) {
                            Object.entries(declaration.employees).forEach(([employeeId, employee]) => {
                                const salaireAnnuel = employee.weeklySalary || 0;
                                const dividendsAndBonuses = (employee.dividends || 0) + (employee.bonuses || 0);
                                const taxeSalaire = calculateTaxeSalaire(salaireAnnuel);
                                const taxeDividendes = calculateTaxeDividendes(dividendsAndBonuses);
                                const totalTaxes = taxeSalaire + taxeDividendes;
                                
                                declarationInfo.innerHTML += `
                                    <div class="employee-detail">
                                        <div class="employee-info">
                                            <span class="employee-name">${employee.name || 'Nom non défini'}</span>
                                            <span class="employee-grade">${employee.grade || 'Grade non défini'}</span>
                                        </div>
                                        <div class="employee-financials">
                                            <div class="financial-item">
                                                <span class="financial-label">Salaire:</span>
                                                <span class="financial-value">${salaireAnnuel.toLocaleString('fr-FR')}€</span>
                                            </div>
                                            <div class="financial-item">
                                                <span class="financial-label">Dividendes:</span>
                                                <span class="financial-value">${dividendsAndBonuses.toLocaleString('fr-FR')}€</span>
                                            </div>
                                            <div class="financial-item">
                                                <span class="financial-label">Taxes:</span>
                                                <span class="financial-value tax-highlight">${totalTaxes.toLocaleString('fr-FR')}€</span>
                                            </div>
                                        </div>
                                    </div>
                                `;
                            });
                        } else {
                            declarationInfo.innerHTML += `
                                <div class="no-employees">
                                    <i class="fas fa-info-circle"></i>
                                    Aucun employé enregistré pour cette déclaration
                                </div>
                            `;
                        }
                        
                        declarationInfo.innerHTML += `
                                    </div>
                                </div>
                            </div>
                        `;
                    });
                    
                    declarationInfo.innerHTML += `
                                </div>
                            </div>
                        </div>
                    `;
                }
            } else {
                declarationInfo.innerHTML = `
                    <div class="declaration-card">
                        <div class="card-content">
                            <div class="empty-state">
                                <i class="fas fa-file-signature"></i>
                                <h3>Aucune déclaration validée</h3>
                                <p>Veuillez remplir et valider votre première déclaration d'impôts.</p>
                            </div>
                        </div>
                    </div>
                `;
            }
        } else {
            declarationInfo.innerHTML = `
                <div class="declaration-card">
                    <div class="card-content">
                        <div class="empty-state">
                            <i class="fas fa-file-signature"></i>
                            <h3>Aucune déclaration validée</h3>
                            <p>Veuillez remplir et valider votre première déclaration d'impôts.</p>
                        </div>
                    </div>
                </div>
            `;
        }
    } catch (error) {
        console.error('❌ Erreur lors du chargement du statut de déclaration:', error);
        showNotification('Erreur lors du chargement de l\'historique', 'error');
    }
}

async function loadDeclarationsRegistry() {
    try {
        const declarationsRef = db.ref('declarations');
        const snapshot = await declarationsRef.once('value');
        const registryContainer = document.getElementById('declarations-registry');
        const declarationsCount = document.getElementById('declarations-count');
        
        registryContainer.innerHTML = '';
        let count = 0;
        
        if (snapshot.exists()) {
            const declarations = snapshot.val();
            let declarationsArray = [];
            
            for (const [declarationId, declaration] of Object.entries(declarations)) {
                declarationsArray.push({ id: declarationId, ...declaration });
            }
            
            declarationsArray.sort((a, b) => b.validatedAt - a.validatedAt);
            
            declarationsArray.forEach(declaration => {
                count++;
                const declarationItem = document.createElement('div');
                declarationItem.className = 'declaration-item';
                declarationItem.innerHTML = `
                    <div class="declaration-header">
                        <h4>${declaration.companyName}</h4>
                        <span class="declaration-week">${declaration.week}</span>
                    </div>
                    <div class="declaration-details">
                        <p><strong>SIRET:</strong> ${declaration.companySiret}</p>
                        <p><strong>Date:</strong> ${new Date(declaration.validatedAt).toLocaleDateString('fr-FR')}</p>
                        <p><strong>Chiffre d'affaires:</strong> ${declaration.turnover.toLocaleString('fr-FR')}€</p>
                        <p><strong>Bénéfices:</strong> ${declaration.profits.toLocaleString('fr-FR')}€</p>
                        <p><strong>Employés:</strong> ${declaration.employeeCount}</p>
                        <p><strong>Total Taxes:</strong> <span class="tax-highlight">${declaration.totalTaxes?.toLocaleString('fr-FR') || 'N/A'}€</span></p>
                    </div>
                `;
                registryContainer.appendChild(declarationItem);
            });
        }
        
        declarationsCount.textContent = count;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement du registre:', error);
        showNotification('Erreur lors du chargement du registre', 'error');
    }
}

function toggleEmployeeForm() {
    const formContainer = document.getElementById('employee-form-container');
    formContainer.style.display = formContainer.style.display === 'none' ? 'block' : 'none';
}

function cancelEmployeeForm() {
    document.getElementById('employee-form-container').style.display = 'none';
    document.getElementById('employee-form').reset();
}

async function handleAddEmployee(e) {
    e.preventDefault();
    
    if (currentCompany) {
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(currentCompany).once('value');
        if (companySnapshot.exists() && companySnapshot.val().suspended) {
            showNotification('Les modifications sont suspendues pour cette entreprise', 'error');
            return;
        }
    }
    
    const name = document.getElementById('employee-name').value.trim();
    const grade = document.getElementById('employee-grade').value.trim();
    const weeklySalary = parseFloat(document.getElementById('weekly-salary').value);
    const dividends = parseFloat(document.getElementById('dividends').value) || 0;
    const bonuses = parseFloat(document.getElementById('bonuses').value) || 0;
    
    if (!name || !grade || !weeklySalary) {
        showNotification('Veuillez remplir tous les champs obligatoires', 'error');
        return;
    }
    
    if (weeklySalary > 150000) {
        showNotification('Le salaire maximum autorisé est de 150 000€', 'error');
        return;
    }
    
    try {
        showLoading(true);
        const newEmployeeRef = db.ref('employees').push();
        await newEmployeeRef.set({
            name,
            grade,
            weeklySalary,
            dividends,
            bonuses,
            companyId: currentCompany,
            createdAt: Date.now()
        });
        
        document.getElementById('employee-form').reset();
        document.getElementById('employee-form-container').style.display = 'none';
        
        await loadEmployees(currentCompany);
        
        showNotification('Employé ajouté avec succès !', 'success');
    } catch (error) {
        console.error('❌ Erreur lors de l\'ajout de l\'employé:', error);
        showNotification('Erreur lors de l\'ajout de l\'employé', 'error');
    } finally {
        showLoading(false);
    }
}

function handleDeclarationCheckbox(e) {
    const validateBtn = document.getElementById('validate-declaration-btn');
    validateBtn.disabled = !e.target.checked;
}

async function handleValidateDeclaration() {
    if (currentCompany) {
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(currentCompany).once('value');
        if (companySnapshot.exists() && companySnapshot.val().suspended) {
            showNotification('Les déclarations sont suspendues pour cette entreprise', 'error');
            return;
        }
    }
    
    const turnover = parseFloat(document.getElementById('turnover').value);
    const profits = parseFloat(document.getElementById('profits').value);
    
    if (!turnover || !profits) {
        showNotification('Veuillez remplir le chiffre d\'affaires et les bénéfices', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const declarationsRef = db.ref('declarations');
        const declarationsSnapshot = await declarationsRef.once('value');
        
        if (declarationsSnapshot.exists()) {
            const declarations = declarationsSnapshot.val();
            for (const [declarationId, declaration] of Object.entries(declarations)) {
                if (declaration.companyId === currentCompany) {
                    const today = new Date();
                    const declarationDate = new Date(declaration.validatedAt);
                    
                    if (today.toDateString() === declarationDate.toDateString()) {
                        showNotification('Vous avez déjà fait une déclaration aujourd\'hui. Contactez l\'administrateur pour réinitialiser.', 'error');
                        return;
                    }
                }
            }
        }
        
        const employeesRef = db.ref('employees');
        const employeesSnapshot = await employeesRef.once('value');
        let employeeCount = 0;
        let totalTaxes = 0;
        
        if (employeesSnapshot.exists()) {
            const employees = employeesSnapshot.val();
            for (const [employeeId, employee] of Object.entries(employees)) {
                if (employee.companyId === currentCompany) {
                    employeeCount++;
                    const taxeSalaire = calculateTaxeSalaire(employee.weeklySalary);
                    const taxeDividendes = calculateTaxeDividendes(employee.dividends + employee.bonuses);
                    totalTaxes += taxeSalaire + taxeDividendes;
                }
            }
        }
        
        const companyRef = db.ref(`companies/${currentCompany}`);
        const companySnapshot = await companyRef.once('value');
        const companyData = companySnapshot.val();
        
        let weekNumber = 1;
        if (declarationsSnapshot.exists()) {
            const declarations = declarationsSnapshot.val();
            let companyDeclarationsCount = 0;
            
            for (const [declarationId, declaration] of Object.entries(declarations)) {
                if (declaration.companyId === currentCompany) {
                    companyDeclarationsCount++;
                }
            }
            
            weekNumber = companyDeclarationsCount + 1;
        }
        
        const newDeclarationRef = db.ref('declarations').push();
        const declarationId = newDeclarationRef.key;
        await newDeclarationRef.set({
            companyId: currentCompany,
            companyName: companyData.name,
            companySiret: companyData.siret,
            turnover,
            profits,
            employeeCount,
            totalTaxes: Math.round(totalTaxes * 100) / 100,
            week: `Semaine ${weekNumber}`,
            validatedAt: Date.now(),
            createdAt: Date.now()
        });
        
        document.getElementById('declaration-date').textContent = new Date().toLocaleDateString('fr-FR');
        document.getElementById('declaration-id').textContent = declarationId.substring(0, 8);
        
        document.getElementById('declaration-form').reset();
        document.getElementById('declaration-checkbox').checked = false;
        document.getElementById('validate-declaration-btn').disabled = true;
        
        await loadDeclarationStatus(currentCompany);
        
        await sendDiscordNotification({
            companyName: companyData.name,
            companySiret: companyData.siret,
            turnover: turnover,
            profits: profits,
            employeeCount: employeeCount,
            totalTaxes: Math.round(totalTaxes * 100) / 100,
            week: `Semaine ${weekNumber}`,
            validatedAt: Date.now()
        });
        
        showNotification('Déclaration validée avec succès !', 'success');
    } catch (error) {
        console.error('❌ Erreur lors de la validation de la déclaration:', error);
        showNotification('Erreur lors de la validation de la déclaration', 'error');
    } finally {
        showLoading(false);
    }
}

async function handleGenerateSiret() {
    const companyName = document.getElementById('company-name').value.trim();
    
    if (!companyName) {
        showNotification('Veuillez entrer un nom d\'entreprise', 'error');
        return;
    }
    
    try {
        showLoading(true);
        const siret = generateSIRET();
        const password = generatePassword();
        
        const newCompanyRef = db.ref('companies').push();
        await newCompanyRef.set({
            name: companyName,
            siret: siret,
            email: siret,
            password: password,
            createdAt: Date.now()
        });
        
        document.getElementById('company-name').value = '';
        
        await loadCompanies();
        
        showNotification(`
            Entreprise "${companyName}" créée avec succès !<br>
            <strong>SIRET:</strong> ${siret}<br>
            <strong>Mot de passe:</strong> ${password}
        `, 'success');
    } catch (error) {
        console.error('❌ Erreur lors de la création de l\'entreprise:', error);
        showNotification('Erreur lors de la création de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

async function handleResetDeclarations() {
    if (confirm('Êtes-vous sûr de vouloir réinitialiser pour une nouvelle semaine ?\n\nCela va :\n- Remettre les salaires des employés à 0\n- Permettre aux entreprises de refaire une déclaration\n- CONSERVER l\'historique des déclarations\n\nLes employés et l\'historique seront conservés.')) {
        try {
            showLoading(true);
            
            const employeesRef = db.ref('employees');
            const employeesSnapshot = await employeesRef.once('value');
            
            if (employeesSnapshot.exists()) {
                const employees = employeesSnapshot.val();
                const updates = {};
                
                for (const [employeeId, employee] of Object.entries(employees)) {
                    updates[`${employeeId}/weeklySalary`] = 0;
                    updates[`${employeeId}/dividends`] = 0;
                    updates[`${employeeId}/bonuses`] = 0;
                }
                
                await employeesRef.update(updates);
            }
            
            showNotification('Nouvelle semaine initialisée ! Les entreprises peuvent maintenant refaire leurs déclarations avec de nouveaux salaires.', 'success');
        } catch (error) {
            console.error('❌ Erreur lors de la réinitialisation:', error);
            showNotification('Erreur lors de la réinitialisation', 'error');
        } finally {
            showLoading(false);
        }
    }
}

async function handleExportData() {
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        const companiesSnapshot = await companiesRef.once('value');
        
        const declarationsRef = db.ref('declarations');
        const declarationsSnapshot = await declarationsRef.once('value');
        
        const employeesRef = db.ref('employees');
        const employeesSnapshot = await employeesRef.once('value');
        
        let allEmployees = {};
        if (employeesSnapshot.exists()) {
            const employeesData = employeesSnapshot.val();
            Object.entries(employeesData).forEach(([employeeId, employee]) => {
                if (employee && typeof employee === 'object') {
                    allEmployees[employeeId] = {
                        ...employee,
                        employeeId: employeeId
                    };
                }
            });
        }
        
        const exportData = {
            companies: companiesSnapshot.exists() ? companiesSnapshot.val() : {},
            declarations: declarationsSnapshot.exists() ? declarationsSnapshot.val() : {},
            employees: allEmployees,
            exportDate: new Date().toISOString(),
            exportedBy: currentUser.email
        };
        
        const pdfContent = generatePDF(exportData);
        downloadFile(pdfContent, `export_impots_${new Date().toISOString().split('T')[0]}.pdf`, 'application/pdf');
        
        showNotification('Export des données réussi !', 'success');
        
    } catch (error) {
        console.error('Erreur lors de l\'export:', error);
        showNotification('Erreur lors de l\'export des données', 'error');
    } finally {
        showLoading(false);
    }
}

function generatePDF(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text('Rapport des Impôts', 15, 25);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Export généré le: ${new Date(data.exportDate).toLocaleDateString('fr-FR')}`, 15, 40);
    doc.text(`Exporté par: ${data.exportedBy}`, 15, 50);
    
    let yPosition = 70;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Entreprises', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.companies).forEach(([companyId, company]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const companyName = company.name || 'Nom non défini';
        const companySiret = company.siret || 'SIRET non défini';
        const companyEmail = company.email || 'Email non défini';
        
        doc.text(`• ${companyName}`, 20, yPosition);
        doc.text(`SIRET: ${companySiret}`, 20, yPosition + 5);
        doc.text(`Email: ${companyEmail}`, 20, yPosition + 10);
        yPosition += 20;
    });
    
    yPosition += 10;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Employés', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.employees).forEach(([employeeId, employee]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const companyName = data.companies[employee.companyId]?.name || 'Inconnue';
        const employeeName = employee.name || 'Nom non défini';
        const employeeEmail = employee.email || 'Email non défini';
        const weeklySalary = employee.weeklySalary || 0;
        const dividends = employee.dividends || 0;
        const bonuses = employee.bonuses || 0;
        const dividendsAndBonuses = dividends + bonuses;
        
        const taxeSalaire = calculateTaxeSalaire(weeklySalary);
        const taxeDividendes = calculateTaxeDividendes(dividendsAndBonuses);
        const totalTaxes = taxeSalaire + taxeDividendes;
        
        doc.text(`• ${employeeName} (${companyName})`, 20, yPosition);
        doc.text(`Email: ${employeeEmail}`, 20, yPosition + 5);
        doc.text(`Salaire: ${weeklySalary}€ | Dividendes: ${dividendsAndBonuses}€ | Taxes: ${totalTaxes}€`, 20, yPosition + 10);
        yPosition += 20;
    });
    
    yPosition += 10;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Déclarations', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.declarations).forEach(([declarationId, declaration]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const companyName = declaration.companyName || 'Entreprise non définie';
        const companySiret = declaration.companySiret || 'SIRET non défini';
        const turnover = declaration.turnover || 0;
        const profits = declaration.profits || 0;
        const totalTaxes = declaration.totalTaxes || 0;
        const week = declaration.week || 'Non définie';
        const validatedDate = declaration.validatedAt ? new Date(declaration.validatedAt).toLocaleDateString('fr-FR') : 'Non validée';
        
        doc.text(`• ${companyName}`, 20, yPosition);
        doc.text(`SIRET: ${companySiret}`, 20, yPosition + 5);
        doc.text(`Chiffre d'affaires: ${turnover}€ | Bénéfices: ${profits}€ | Taxes: ${totalTaxes}€`, 20, yPosition + 10);
        doc.text(`Semaine: ${week} | Date: ${validatedDate}`, 20, yPosition + 15);
        yPosition += 25;
    });
    
    return doc.output('blob');
}

function handleCompanySelectChange() {
    const companySelect = document.getElementById('company-select');
    const exportBtn = document.getElementById('export-company-data-btn');
    
    if (companySelect.value) {
        exportBtn.disabled = false;
    } else {
        exportBtn.disabled = true;
    }
}

async function handleExportSelectedCompany() {
    const companySelect = document.getElementById('company-select');
    const selectedCompanyId = companySelect.value;
    
    if (!selectedCompanyId) {
        showNotification('Veuillez sélectionner une entreprise', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(selectedCompanyId).once('value');
        
        if (!companySnapshot.exists()) {
            showNotification('Entreprise non trouvée', 'error');
            return;
        }
        
        const company = companySnapshot.val();
        
        const employeesRef = db.ref('employees');
        const employeesSnapshot = await employeesRef.once('value');
        
        let companyEmployees = {};
        if (employeesSnapshot.exists()) {
            const employeesData = employeesSnapshot.val();
            Object.entries(employeesData).forEach(([employeeId, employee]) => {
                if (employee && employee.companyId === selectedCompanyId) {
                    companyEmployees[employeeId] = {
                        ...employee,
                        employeeId: employeeId
                    };
                }
            });
        }
        
        const declarationsRef = db.ref('declarations');
        const declarationsSnapshot = await declarationsRef.once('value');
        
        const companyDeclarations = {};
        if (declarationsSnapshot.exists()) {
            Object.entries(declarationsSnapshot.val()).forEach(([id, declaration]) => {
                if (declaration.companyId === selectedCompanyId) {
                    companyDeclarations[id] = declaration;
                }
            });
        }
        
        const exportData = {
            companyId: selectedCompanyId,
            company: company,
            employees: companyEmployees,
            declarations: companyDeclarations,
            exportDate: new Date().toISOString(),
            exportedBy: currentUser.email
        };
        
        const pdfContent = generateSelectedCompanyPDF(exportData);
        downloadFile(pdfContent, `export_${company.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`, 'application/pdf');
        
        showNotification(`Export de ${company.name} réussi !`, 'success');
        
    } catch (error) {
        console.error('Erreur lors de l\'export de l\'entreprise sélectionnée:', error);
        showNotification('Erreur lors de l\'export de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

function generateSelectedCompanyPDF(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text(`Rapport - ${data.company.name}`, 15, 25);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Export généré le: ${new Date(data.exportDate).toLocaleDateString('fr-FR')}`, 15, 40);
    doc.text(`Exporté par: ${data.exportedBy}`, 15, 50);
    
    let yPosition = 70;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Informations Entreprise', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    const companyName = data.company.name || 'Nom non défini';
    const companySiret = data.company.siret || 'SIRET non défini';
    const companyEmail = data.company.email || 'Email non défini';
    const createdDate = data.company.createdAt ? new Date(data.company.createdAt).toLocaleDateString('fr-FR') : 'Non définie';
    
    doc.text(`Nom: ${companyName}`, 20, yPosition);
    doc.text(`SIRET: ${companySiret}`, 20, yPosition + 5);
    doc.text(`Email: ${companyEmail}`, 20, yPosition + 10);
    doc.text(`Créée le: ${createdDate}`, 20, yPosition + 15);
    yPosition += 25;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Employés', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.employees).forEach(([employeeId, employee]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const employeeName = employee.name || 'Nom non défini';
        const employeeEmail = employee.email || 'Email non défini';
        const weeklySalary = employee.weeklySalary || 0;
        const dividends = employee.dividends || 0;
        const bonuses = employee.bonuses || 0;
        const dividendsAndBonuses = dividends + bonuses;
        
        const taxeSalaire = calculateTaxeSalaire(weeklySalary);
        const taxeDividendes = calculateTaxeDividendes(dividendsAndBonuses);
        const totalTaxes = taxeSalaire + taxeDividendes;
        
        const hireDate = employee.createdAt ? new Date(employee.createdAt).toLocaleDateString('fr-FR') : 'Non définie';
        
        doc.text(`• ${employeeName}`, 20, yPosition);
        doc.text(`Email: ${employeeEmail}`, 20, yPosition + 5);
        doc.text(`Salaire hebdomadaire: ${weeklySalary}€`, 20, yPosition + 10);
        doc.text(`Dividendes: ${dividendsAndBonuses}€ | Taxes: ${totalTaxes}€`, 20, yPosition + 15);
        doc.text(`Date d'embauche: ${hireDate}`, 20, yPosition + 20);
        yPosition += 30;
    });
    
    yPosition += 10;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Déclarations', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.declarations).forEach(([declarationId, declaration]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const companyName = declaration.companyName || 'Entreprise non définie';
        const companySiret = declaration.companySiret || 'SIRET non défini';
        const turnover = declaration.turnover || 0;
        const profits = declaration.profits || 0;
        const totalTaxes = declaration.totalTaxes || 0;
        const week = declaration.week || 'Non définie';
        const validatedDate = declaration.validatedAt ? new Date(declaration.validatedAt).toLocaleDateString('fr-FR') : 'Non validée';
        
        doc.text(`• ${companyName}`, 20, yPosition);
        doc.text(`SIRET: ${companySiret}`, 20, yPosition + 5);
        doc.text(`Chiffre d'affaires: ${turnover}€`, 20, yPosition + 10);
        doc.text(`Bénéfices: ${profits}€ | Taxes: ${totalTaxes}€`, 20, yPosition + 15);
        doc.text(`Semaine: ${week}`, 20, yPosition + 20);
        doc.text(`Date de validation: ${validatedDate}`, 20, yPosition + 25);
        yPosition += 35;
    });
    
    return doc.output('blob');
}

function handleSuspendCompanySelectChange() {
    const suspendSelect = document.getElementById('suspend-company-select');
    const suspendBtn = document.getElementById('suspend-company-btn');
    const unsuspendBtn = document.getElementById('unsuspend-company-btn');
    
    if (suspendSelect.value) {
        suspendBtn.disabled = false;
        unsuspendBtn.disabled = false;
    } else {
        suspendBtn.disabled = true;
        unsuspendBtn.disabled = true;
    }
}

async function handleSuspendCompany() {
    const suspendSelect = document.getElementById('suspend-company-select');
    const companyId = suspendSelect.value;
    
    if (!companyId) {
        showNotification('Veuillez sélectionner une entreprise', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        await companiesRef.child(companyId).update({
            suspended: true,
            suspendedAt: Date.now(),
            suspendedBy: currentUser.email
        });
        
        showNotification('Entreprise suspendue avec succès', 'success');
        loadCompanies();
        
    } catch (error) {
        console.error('Erreur lors de la suspension:', error);
        showNotification('Erreur lors de la suspension de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

async function handleUnsuspendCompany() {
    const suspendSelect = document.getElementById('suspend-company-select');
    const companyId = suspendSelect.value;
    
    if (!companyId) {
        showNotification('Veuillez sélectionner une entreprise', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        await companiesRef.child(companyId).update({
            suspended: false,
            unsuspendedAt: Date.now(),
            unsuspendedBy: currentUser.email
        });
        
        showNotification('Entreprise réactivée avec succès', 'success');
        loadCompanies();
        
    } catch (error) {
        console.error('Erreur lors de la réactivation:', error);
        showNotification('Erreur lors de la réactivation de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

function handlePasswordCompanySelectChange() {
    const passwordSelect = document.getElementById('password-company-select');
    const passwordInput = document.getElementById('new-password-input');
    const changeBtn = document.getElementById('change-password-btn');
    
    clearPasswordNotification();
    
    if (passwordSelect.value) {
        passwordInput.disabled = false;
        passwordInput.focus();
    } else {
        passwordInput.disabled = true;
        passwordInput.value = '';
        changeBtn.disabled = true;
    }
}

function handlePasswordInputChange() {
    const passwordInput = document.getElementById('new-password-input');
    const changeBtn = document.getElementById('change-password-btn');
    const passwordSelect = document.getElementById('password-company-select');
    
    const password = passwordInput.value.trim();
    const passwordLength = password.length;
    
    if (passwordSelect.value) {
        if (passwordLength === 0) {
            changeBtn.disabled = true;
            clearPasswordNotification();
        } else if (passwordLength < 6) {
            changeBtn.disabled = true;
            showPasswordNotification(`Mot de passe trop court (${passwordLength}/6 caractères)`, 'warning');
        } else {
            changeBtn.disabled = false;
            showPasswordNotification('Mot de passe valide', 'success');
        }
    } else {
        changeBtn.disabled = true;
        clearPasswordNotification();
    }
}

function showPasswordNotification(message, type) {
    const existingNotification = document.getElementById('password-notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    const notification = document.createElement('div');
    notification.id = 'password-notification';
    notification.className = `password-notification ${type}`;
    notification.textContent = message;
    
    const passwordInput = document.getElementById('new-password-input');
    passwordInput.parentNode.appendChild(notification);
}

function clearPasswordNotification() {
    const existingNotification = document.getElementById('password-notification');
    if (existingNotification) {
        existingNotification.remove();
    }
}

async function handleChangePassword() {
    const passwordSelect = document.getElementById('password-company-select');
    const passwordInput = document.getElementById('new-password-input');
    const changeBtn = document.getElementById('change-password-btn');
    
    const companyId = passwordSelect.value;
    const newPassword = passwordInput.value.trim();
    
    if (!companyId) {
        showNotification('Veuillez sélectionner une entreprise', 'error');
        return;
    }
    
    if (!newPassword) {
        showNotification('Veuillez saisir un nouveau mot de passe', 'error');
        passwordInput.focus();
        return;
    }
    
    if (newPassword.length < 6) {
        showNotification('Le mot de passe doit contenir au moins 6 caractères', 'error');
        passwordInput.focus();
        return;
    }
    
    const companyName = passwordSelect.options[passwordSelect.selectedIndex].textContent;
    
    if (!confirm(`Modifier le mot de passe de "${companyName}" ?\n\nNouveau mot de passe: ${newPassword}`)) {
        return;
    }
    
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(companyId).once('value');
        
        if (!companySnapshot.exists()) {
            showNotification('Entreprise introuvable', 'error');
            return;
        }
        
        await companiesRef.child(companyId).update({
            password: newPassword,
            passwordChangedAt: Date.now(),
            passwordChangedBy: currentUser.email
        });
        
        passwordInput.value = '';
        passwordSelect.value = '';
        clearPasswordNotification();
        passwordSelect.dispatchEvent(new Event('change'));
        
        await loadCompanies();
        
        showNotification(`Mot de passe de "${companyName}" modifié avec succès`, 'success');
        
    } catch (error) {
        console.error('❌ Erreur lors du changement de mot de passe:', error);
        showNotification('Erreur lors du changement de mot de passe', 'error');
    } finally {
        showLoading(false);
    }
}

function handleClearCompanySelectChange() {
    const clearSelect = document.getElementById('clear-company-select');
    const clearBtn = document.getElementById('clear-company-btn');
    
    if (clearSelect.value) {
        clearBtn.disabled = false;
    } else {
        clearBtn.disabled = true;
    }
}

async function handleClearCompany() {
    const clearSelect = document.getElementById('clear-company-select');
    const companyId = clearSelect.value;
    
    if (!companyId) {
        showNotification('Veuillez sélectionner une entreprise', 'error');
        return;
    }
    
    const companyName = clearSelect.options[clearSelect.selectedIndex].textContent;
    
    if (!confirm(`⚠️ ATTENTION: Cette action est IRRÉVERSIBLE !\n\nVous êtes sur le point de vider complètement:\n• Tous les employés de "${companyName}"\n• Tout l'historique de déclarations\n• Toutes les données de l'entreprise\n\nL'entreprise sera conservée mais vidée.\n\nÊtes-vous certain de vouloir continuer ?`)) {
        return;
    }
    
    if (!confirm(`DERNIÈRE CONFIRMATION:\n\nVidage complet de "${companyName}"\n\n• Employés: SUPPRIMÉS\n• Historique: SUPPRIMÉ\n• Déclarations: SUPPRIMÉES\n• Entreprise: CONSERVÉE\n\nConfirmer le vidage ?`)) {
        return;
    }
    
    try {
        showLoading(true);
        
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(companyId).once('value');
        
        if (!companySnapshot.exists()) {
            showNotification('Entreprise introuvable', 'error');
            return;
        }
        
        const company = companySnapshot.val();
        
        const employeesRef = db.ref('employees');
        const employeesSnapshot = await employeesRef.once('value');
        
        if (employeesSnapshot.exists()) {
            const employees = employeesSnapshot.val();
            const deletePromises = [];
            
            Object.entries(employees).forEach(([employeeId, employee]) => {
                if (employee.companyId === companyId) {
                    deletePromises.push(employeesRef.child(employeeId).remove());
                }
            });
            
            await Promise.all(deletePromises);
        }
        
        const declarationsRef = db.ref('declarations');
        const declarationsSnapshot = await declarationsRef.once('value');
        
        if (declarationsSnapshot.exists()) {
            const declarations = declarationsSnapshot.val();
            const deletePromises = [];
            
            Object.entries(declarations).forEach(([declarationId, declaration]) => {
                if (declaration.companyId === companyId) {
                    deletePromises.push(declarationsRef.child(declarationId).remove());
                }
            });
            
            await Promise.all(deletePromises);
        }
        
        clearSelect.value = '';
        clearSelect.dispatchEvent(new Event('change'));
        
        await loadCompanies();
        
        if (currentCompany === companyId) {
            await loadDeclarationStatus(companyId);
            await loadEmployees(companyId);
        }
        
        showNotification(`Entreprise "${company.name}" vidée avec succès`, 'success');
        
    } catch (error) {
        console.error('❌ Erreur lors de la suppression de l\'entreprise:', error);
        showNotification('Erreur lors de la suppression de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

function checkCompanySuspension(companyId) {
    const suspensionBanner = document.getElementById('suspension-banner');
    const validateBtn = document.getElementById('validate-declaration-btn');
    const addEmployeeBtn = document.getElementById('add-employee-btn');
    const employeeForm = document.getElementById('employee-form');
    
    if (companyId) {
        const companiesRef = db.ref('companies');
        companiesRef.child(companyId).once('value').then(snapshot => {
            if (snapshot.exists()) {
                const company = snapshot.val();
                if (company.suspended) {
                    suspensionBanner.style.display = 'block';
                    validateBtn.disabled = true;
                    addEmployeeBtn.disabled = true;
                    employeeForm.style.display = 'none';
                    
                    const salaryInputs = document.querySelectorAll('.salary-input');
                    const dividendsInputs = document.querySelectorAll('.dividends-input');
                    
                    salaryInputs.forEach(input => {
                        input.disabled = true;
                        input.style.opacity = '0.5';
                    });
                    
                    dividendsInputs.forEach(input => {
                        input.disabled = true;
                        input.style.opacity = '0.5';
                    });
                } else {
                    suspensionBanner.style.display = 'none';
                    validateBtn.disabled = false;
                    addEmployeeBtn.disabled = false;
                    
                    const salaryInputs = document.querySelectorAll('.salary-input');
                    const dividendsInputs = document.querySelectorAll('.dividends-input');
                    
                    salaryInputs.forEach(input => {
                        input.disabled = false;
                        input.style.opacity = '1';
                    });
                    
                    dividendsInputs.forEach(input => {
                        input.disabled = false;
                        input.style.opacity = '1';
                    });
                }
            }
        });
    } else {
        suspensionBanner.style.display = 'none';
        validateBtn.disabled = false;
        addEmployeeBtn.disabled = false;
        
        const salaryInputs = document.querySelectorAll('.salary-input');
        const dividendsInputs = document.querySelectorAll('.dividends-input');
        
        salaryInputs.forEach(input => {
            input.disabled = false;
            input.style.opacity = '1';
        });
        
        dividendsInputs.forEach(input => {
            input.disabled = false;
            input.style.opacity = '1';
        });
    }
}

function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
}

async function handleExportCompany() {
    if (!currentCompany) {
        showNotification('Aucune entreprise sélectionnée', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const employeesRef = db.ref('employees');
        const employeesSnapshot = await employeesRef.once('value');
        
        let companyEmployees = {};
        if (employeesSnapshot.exists()) {
            const employeesData = employeesSnapshot.val();
            Object.entries(employeesData).forEach(([employeeId, employee]) => {
                if (employee && employee.companyId === currentCompany) {
                    companyEmployees[employeeId] = {
                        ...employee,
                        employeeId: employeeId
                    };
                }
            });
        }
        
        const declarationsRef = db.ref('declarations');
        const declarationsSnapshot = await declarationsRef.once('value');
        
        const companyDeclarations = {};
        if (declarationsSnapshot.exists()) {
            Object.entries(declarationsSnapshot.val()).forEach(([id, declaration]) => {
                if (declaration.companyId === currentCompany) {
                    companyDeclarations[id] = declaration;
                }
            });
        }
        
        const exportData = {
            companyId: currentCompany,
            employees: companyEmployees,
            declarations: companyDeclarations,
            exportDate: new Date().toISOString(),
            exportedBy: currentUser.email
        };
        
        const pdfContent = generateCompanyPDF(exportData);
        downloadFile(pdfContent, `export_entreprise_${currentCompany}_${new Date().toISOString().split('T')[0]}.pdf`, 'application/pdf');
        
        showNotification('Export de l\'entreprise réussi !', 'success');
        
    } catch (error) {
        console.error('Erreur lors de l\'export de l\'entreprise:', error);
        showNotification('Erreur lors de l\'export de l\'entreprise', 'error');
    } finally {
        showLoading(false);
    }
}

function generateCompanyPDF(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text('Rapport Entreprise', 15, 25);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Export généré le: ${new Date(data.exportDate).toLocaleDateString('fr-FR')}`, 15, 40);
    doc.text(`Exporté par: ${data.exportedBy}`, 15, 50);
    
    let yPosition = 70;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Employés', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.employees).forEach(([employeeId, employee]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        const employeeName = employee.name || 'Nom non défini';
        const employeeEmail = employee.email || 'Email non défini';
        const weeklySalary = employee.weeklySalary || 0;
        const dividends = employee.dividends || 0;
        const bonuses = employee.bonuses || 0;
        const dividendsAndBonuses = dividends + bonuses;
        
        const taxeSalaire = calculateTaxeSalaire(weeklySalary);
        const taxeDividendes = calculateTaxeDividendes(dividendsAndBonuses);
        const totalTaxes = taxeSalaire + taxeDividendes;
        
        const hireDate = employee.createdAt ? new Date(employee.createdAt).toLocaleDateString('fr-FR') : 'Non définie';
        
        doc.text(`• ${employeeName}`, 20, yPosition);
        doc.text(`Email: ${employeeEmail}`, 20, yPosition + 5);
        doc.text(`Salaire hebdomadaire: ${weeklySalary}€`, 20, yPosition + 10);
        doc.text(`Dividendes: ${dividendsAndBonuses}€ | Taxes: ${totalTaxes}€`, 20, yPosition + 15);
        doc.text(`Date d'embauche: ${hireDate}`, 20, yPosition + 20);
        yPosition += 30;
    });
    
    yPosition += 10;
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Déclarations', 15, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    Object.entries(data.declarations).forEach(([declarationId, declaration]) => {
        if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
        }
        
        doc.text(`• ${declaration.companyName}`, 20, yPosition);
        doc.text(`Chiffre d'affaires: ${declaration.turnover || 0}€`, 20, yPosition + 5);
        doc.text(`Bénéfices: ${declaration.profits || 0}€ | Taxes: ${declaration.totalTaxes || 0}€`, 20, yPosition + 10);
        doc.text(`Semaine: ${declaration.week || ''}`, 20, yPosition + 15);
        doc.text(`Date de validation: ${declaration.validatedAt ? new Date(declaration.validatedAt).toLocaleDateString('fr-FR') : 'Non validée'}`, 20, yPosition + 20);
        yPosition += 30;
    });
    
    return doc.output('blob');
}

async function loadTaxRates() {
    try {
        const taxRatesRef = db.ref('taxRates');
        const snapshot = await taxRatesRef.once('value');
        
        if (snapshot.exists()) {
            const rates = snapshot.val();
            taxBrackets = rates;
        }
        
        const dividendsTaxRef = db.ref('dividendsTaxRate');
        const dividendsTaxSnapshot = await dividendsTaxRef.once('value');
        
        if (dividendsTaxSnapshot.exists()) {
            dividendsTaxRate = dividendsTaxSnapshot.val();
        }
        
        if (adminScreen && adminScreen.classList.contains('active')) {
            document.getElementById('bracket1-rate').value = taxBrackets.bracket1.rate;
            document.getElementById('bracket2-rate').value = taxBrackets.bracket2.rate;
            document.getElementById('bracket3-rate').value = taxBrackets.bracket3.rate;
            document.getElementById('bracket4-rate').value = taxBrackets.bracket4.rate;
            document.getElementById('dividends-tax-rate').value = dividendsTaxRate;
        }
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des taux d\'impôts:', error);
        showNotification('Erreur lors du chargement des taux d\'impôts', 'error');
    }
}

async function handleSaveTaxRates() {
    try {
        showLoading(true);
        
        const newRates = {
            bracket1: { min: 0, max: 50000, rate: parseFloat(document.getElementById('bracket1-rate').value) },
            bracket2: { min: 50000, max: 75000, rate: parseFloat(document.getElementById('bracket2-rate').value) },
            bracket3: { min: 75000, max: 100000, rate: parseFloat(document.getElementById('bracket3-rate').value) },
            bracket4: { min: 100000, max: 150000, rate: parseFloat(document.getElementById('bracket4-rate').value) }
        };
        
        const newDividendsTaxRate = parseFloat(document.getElementById('dividends-tax-rate').value);
        
        const taxRatesRef = db.ref('taxRates');
        await taxRatesRef.set(newRates);
        
        const dividendsTaxRef = db.ref('dividendsTaxRate');
        await dividendsTaxRef.set(newDividendsTaxRate);
        
        taxBrackets = newRates;
        dividendsTaxRate = newDividendsTaxRate;
        
        if (currentCompany) {
            await loadEmployees(currentCompany);
        }
        
        showNotification('Taux d\'impôts sauvegardés avec succès !', 'success');
        
    } catch (error) {
        console.error('❌ Erreur lors de la sauvegarde des taux d\'impôts:', error);
        showNotification('Erreur lors de la sauvegarde des taux d\'impôts', 'error');
    } finally {
        showLoading(false);
    }
}

async function loadDiscordConfig() {
    try {
        const discordConfigRef = db.ref('discordConfig');
        const snapshot = await discordConfigRef.once('value');
        
        if (snapshot.exists()) {
            const config = snapshot.val();
            discordWebhookUrl = config.webhookUrl || '';
            discordEnabled = config.enabled || false;
            
            document.getElementById('discord-webhook-url').value = discordWebhookUrl;
            document.getElementById('discord-enabled').checked = discordEnabled;
            updateDiscordStatus();
        }
    } catch (error) {
        console.error('❌ Erreur lors du chargement de la config Discord:', error);
    }
}

async function handleSaveDiscordConfig() {
    try {
        showLoading(true);
        
        const webhookUrl = document.getElementById('discord-webhook-url').value.trim();
        const enabled = document.getElementById('discord-enabled').checked;
        
        if (enabled && !webhookUrl) {
            showNotification('Veuillez entrer une URL de webhook Discord', 'error');
            return;
        }
        
        if (enabled && !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
            showNotification('URL de webhook Discord invalide', 'error');
            return;
        }
        
        const discordConfigRef = db.ref('discordConfig');
        await discordConfigRef.set({
            webhookUrl: webhookUrl,
            enabled: enabled,
            updatedAt: Date.now(),
            updatedBy: currentUser.email
        });
        
        discordWebhookUrl = webhookUrl;
        discordEnabled = enabled;
        
        updateDiscordStatus();
        showNotification('Configuration Discord sauvegardée !', 'success');
        
    } catch (error) {
        console.error('❌ Erreur lors de la sauvegarde de la config Discord:', error);
        showNotification('Erreur lors de la sauvegarde de la configuration', 'error');
    } finally {
        showLoading(false);
    }
}

async function handleTestDiscord() {
    if (!discordEnabled || !discordWebhookUrl) {
        showNotification('Veuillez d\'abord configurer et activer Discord', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        const testMessage = {
            content: '🧪 **Test de notification Discord**',
            embeds: [{
                title: 'Configuration Discord',
                description: 'Le webhook Discord est correctement configuré !',
                color: 0x00ff00,
                timestamp: new Date().toISOString(),
                fields: [
                    {
                        name: 'Status',
                        value: '✅ Connecté',
                        inline: true
                    },
                    {
                        name: 'Test effectué par',
                        value: currentUser.email,
                        inline: true
                    }
                ]
            }]
        };
        
        const response = await fetch(discordWebhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testMessage)
        });
        
        if (response.ok) {
            showNotification('Test Discord envoyé avec succès !', 'success');
        } else {
            showNotification('Erreur lors de l\'envoi du test Discord', 'error');
        }
        
    } catch (error) {
        console.error('❌ Erreur lors du test Discord:', error);
        showNotification('Erreur lors du test Discord', 'error');
    } finally {
        showLoading(false);
    }
}

function updateDiscordStatus() {
    const statusElement = document.getElementById('discord-status');
    const statusIndicator = document.getElementById('discord-status-indicator');
    const statusDot = statusIndicator.querySelector('.status-dot');
    const statusText = statusIndicator.querySelector('.status-text');
    
    if (discordEnabled && discordWebhookUrl) {
        statusElement.textContent = 'Activé';
        statusIndicator.className = 'status-indicator connected';
        statusText.textContent = 'Connecté';
    } else if (discordWebhookUrl && !discordEnabled) {
        statusElement.textContent = 'Configuré mais désactivé';
        statusIndicator.className = 'status-indicator';
        statusText.textContent = 'Désactivé';
    } else {
        statusElement.textContent = 'Non configuré';
        statusIndicator.className = 'status-indicator';
        statusText.textContent = 'Non configuré';
    }
}

async function sendDiscordNotification(declarationData) {
    if (!discordEnabled || !discordWebhookUrl) {
        return;
    }
    
    try {
        const message = {
            content: '📊 **Nouvelle déclaration d\'impôts**',
            embeds: [{
                title: `🏢 ${declarationData.companyName}`,
                description: `Déclaration validée pour la ${declarationData.week}`,
                color: 0x0099ff,
                timestamp: new Date(declarationData.validatedAt).toISOString(),
                fields: [
                    {
                        name: 'SIRET',
                        value: declarationData.companySiret,
                        inline: true
                    },
                    {
                        name: 'Chiffre d\'affaires',
                        value: `${declarationData.turnover.toLocaleString('fr-FR')}€`,
                        inline: true
                    },
                    {
                        name: 'Bénéfices',
                        value: `${declarationData.profits.toLocaleString('fr-FR')}€`,
                        inline: true
                    },
                    {
                        name: 'Nombre d\'employés',
                        value: declarationData.employeeCount.toString(),
                        inline: true
                    },
                    {
                        name: 'Total des taxes',
                        value: `${declarationData.totalTaxes?.toLocaleString('fr-FR') || 'N/A'}€`,
                        inline: true
                    },
                    {
                        name: 'Date de validation',
                        value: new Date(declarationData.validatedAt).toLocaleDateString('fr-FR'),
                        inline: true
                    }
                ],
                footer: {
                    text: 'Système de gestion des impôts - Grand Paris RP'
                }
            }]
        };
        
        await fetch(discordWebhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message)
        });
        
    } catch (error) {
        console.error('❌ Erreur lors de l\'envoi de la notification Discord:', error);
    }
}

function showNotification(message, type = 'info') {
    const container = document.getElementById('notification-container');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = message;
    
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function showLoading(show) {
    const buttons = document.querySelectorAll('button');
    buttons.forEach(btn => {
        btn.disabled = show;
    });
    
    if (show) {
        document.body.classList.add('loading');
    } else {
        document.body.classList.remove('loading');
    }
}

window.deleteCompany = async function(companyId) {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette entreprise ?')) {
        try {
            showLoading(true);
            await db.ref(`companies/${companyId}`).remove();
            await loadCompanies();
            showNotification('Entreprise supprimée avec succès', 'success');
        } catch (error) {
            console.error('❌ Erreur lors de la suppression de l\'entreprise:', error);
            showNotification('Erreur lors de la suppression de l\'entreprise', 'error');
        } finally {
            showLoading(false);
        }
    }
};

window.deleteEmployee = async function(employeeId) {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet employé ?')) {
        try {
            showLoading(true);
            await db.ref(`employees/${employeeId}`).remove();
            await loadEmployees(currentCompany);
            showNotification('Employé supprimé avec succès', 'success');
        } catch (error) {
            console.error('❌ Erreur lors de la suppression de l\'employé:', error);
            showNotification('Erreur lors de la suppression de l\'employé', 'error');
        } finally {
            showLoading(false);
        }
    }
};

window.updateEmployeeSalary = async function(employeeId, newSalary) {
    if (currentCompany) {
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(currentCompany).once('value');
        if (companySnapshot.exists() && companySnapshot.val().suspended) {
            showNotification('Les modifications sont suspendues pour cette entreprise', 'error');
            await loadEmployees(currentCompany);
            return;
        }
    }
    
    const salary = parseFloat(newSalary);
    
    if (salary > 150000) {
        showNotification('Le salaire maximum autorisé est de 150 000€', 'error');
        await loadEmployees(currentCompany);
        return;
    }
    
    try {
        await db.ref(`employees/${employeeId}/weeklySalary`).set(salary);
        await loadEmployees(currentCompany);
        showNotification('Salaire mis à jour avec succès', 'success');
    } catch (error) {
        console.error('❌ Erreur lors de la mise à jour du salaire:', error);
        showNotification('Erreur lors de la mise à jour du salaire', 'error');
    }
};

window.updateEmployeeDividends = async function(employeeId, newDividends) {
    if (currentCompany) {
        const companiesRef = db.ref('companies');
        const companySnapshot = await companiesRef.child(currentCompany).once('value');
        if (companySnapshot.exists() && companySnapshot.val().suspended) {
            showNotification('Les modifications sont suspendues pour cette entreprise', 'error');
            await loadEmployees(currentCompany);
            return;
        }
    }
    
    const dividends = parseFloat(newDividends) || 0;
    
    try {
        await db.ref(`employees/${employeeId}/dividends`).set(dividends);
        await loadEmployees(currentCompany);
        showNotification('Dividendes mis à jour avec succès', 'success');
    } catch (error) {
        console.error('❌ Erreur lors de la mise à jour des dividendes:', error);
        showNotification('Erreur lors de la mise à jour des dividendes', 'error');
    }
};
