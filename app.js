// ====================================================================
// 1. SERVICES: Gerenciamento de Dados (DBService)
// ====================================================================

/**
 * Serviço responsável por toda a comunicação com o LocalStorage, 
 * agindo como uma camada de abstração do "Banco de Dados" (DB).
 */
class DBService {
    static DB_KEY = 'assetManagerDbV2';

    /** @type {Object<string, Array<any>>} Estrutura inicial do DB */
    static defaultDB = {
        tenants: [],
        users: [],
        sectors: [],
        machines: [],
        components: [],
        componentInstances: [], 
        suppliers: [],
        history: [],
        maintenanceLogs: []
    };

    /** @type {Object<string, Array<any>>} Dados carregados */
    static db = {}; 

    static load() {
        const stored = localStorage.getItem(DBService.DB_KEY);
        if (stored) {
            DBService.db = JSON.parse(stored);
        } else {
            DBService.db = JSON.parse(JSON.stringify(DBService.defaultDB));
            DBService.initializeTestData(); // Inicializa se estiver vazio
        }
        return DBService.db;
    }

    static save() {
        localStorage.setItem(DBService.DB_KEY, JSON.stringify(DBService.db));
    }

    /** @returns {number} ID simples baseado no timestamp. */
    static generateId(entityName) {
        // Garantindo que o ID seja o máximo + 1 da entidade ou 1 se vazia
        const maxId = DBService.db[entityName].reduce((max, item) => Math.max(max, item.id || 0), 0);
        return maxId + 1;
    }

    /**
     * Inicializa dados de teste se o banco estiver vazio.
     */
    static initializeTestData() {
        if (DBService.db.tenants.length === 0) {
            const tenantId = 1;
            const userId = 1;

            DBService.db.tenants.push({ id: tenantId, name: 'ACME Corp. Demo' });
            DBService.db.users.push({
                id: userId,
                username: 'admin',
                password_hash: btoa('123').slice(0, 15),
                role: 'Admin',
                full_name: 'Admin Master',
                email: 'admin@acme.com',
                tenant_id: tenantId,
                // Mantendo o avatar inicial como placeholder
                photo_url: 'https://i.pravatar.cc/150?img=68', 
                bio: 'Administrador principal do sistema Asset Manager Pro.'
            });
            DBService.db.sectors.push(
                { id: 101, tenant_id: tenantId, name: 'TI' },
                { id: 102, tenant_id: tenantId, name: 'Financeiro' }
            );
            DBService.db.suppliers.push(
                { id: 201, tenant_id: tenantId, name: 'Tech Distributor', contact: 'Maria', phone: '11987654321', email: 'contato@tech.com' }
            );
            DBService.db.components.push(
                { id: 301, tenant_id: tenantId, name: 'SSD 500GB NVMe', quantity: 15, allocated: 2, min_stock: 5, supplier_id: 201, cost: 350.00 },
                { id: 302, tenant_id: tenantId, name: 'Memória RAM 8GB DDR4', quantity: 30, allocated: 10, min_stock: 10, supplier_id: 201, cost: 180.00 }
            );
            DBService.db.machines.push(
                {
                    id: 401, tenant_id: tenantId, patrimony_tag: 'M-1001', serial: 'SN-A1B2C3D4', type: 'Notebook',
                    cpu: 'Core i7 11th Gen', ram: 16, os: 'Windows 11 Pro', sector_id: 101,
                    warranty_end: '2025-10-01', status: 'Em Uso', current_user_name: 'João Silva', checkin_date: '2024-01-15'
                },
                {
                    id: 402, tenant_id: tenantId, patrimony_tag: 'M-1002', serial: 'SN-X9Y8Z7W6', type: 'Desktop',
                    cpu: 'Core i5 9th Gen', ram: 8, os: 'Windows 10 Pro', sector_id: 102,
                    warranty_end: '2023-05-20', status: 'Manutenção', current_user_name: 'Estoque', checkin_date: '2024-03-01'
                }
            );
            DBService.db.componentInstances.push(
                { id: 501, tenant_id: tenantId, machine_id: 401, component_id: 301, serial: 'SSD-A123' },
                { id: 502, tenant_id: tenantId, machine_id: 401, component_id: 302, serial: 'RAM-X456' }
            );
            DBService.db.maintenanceLogs.push(
                { id: 601, tenant_id: tenantId, machine_id: 402, start_date: '2024-03-01', end_date: null, status: 'Manutenção', cost: 150.00, description: 'Troca de Fonte de Alimentação.', logged_by: 'Admin', log_date: '2024-03-01' }
            );

            DBService.save();
        }
    }
}

// ====================================================================
// 2. RENDERING: Manipulação do DOM (Renderer)
// ====================================================================

/**
 * Utilitários para renderização e manipulação de elementos UI.
 */
class Renderer {
    static formatCurrency(value) {
        return (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    static getNameById(entityName, id, currentTenantId) {
        if (!id) return 'N/A';
        const entities = DBService.db[entityName].filter(e => e.tenant_id === currentTenantId);
        const entity = entities.find(e => e.id === id);
        return entity ? entity.name : 'Desconhecido';
    }

    /**
     * Lógica de ordenação genérica para tabelas.
     */
    static sortData(items, column, direction) {
        if (!items || items.length === 0) return [];
        return items.sort((a, b) => {
            const valA = a[column];
            const valB = b[column];
            let comparison = 0;

            if (valA === null || valA === undefined || valA === "") comparison = -1;
            else if (valB === null || valB === undefined || valB === "") comparison = 1;
            else if (typeof valA === 'string' && typeof valB === 'string') {
                comparison = valA.localeCompare(valB, 'pt', { sensitivity: 'base' });
            } else if (typeof valA === 'number' && typeof valB === 'number') {
                comparison = valA - valB;
            }

            return direction === 'desc' ? comparison * -1 : comparison;
        });
    }

    /**
     * Renderiza o painel de KPIs e Widgets.
     */
    static renderDashboard(appInstance) {
        const machines = appInstance.getEntities('machines');
        const components = appInstance.getEntities('components');
        const maintenanceLogs = appInstance.getEntities('maintenanceLogs');

        // KPI 1: Total de Ativos
        document.getElementById('kpi-total-machines').textContent = machines.length;

        // KPI 2: Ativos em Manutenção
        const maintenanceCount = machines.filter(m => m.status === 'Manutenção').length;
        document.getElementById('kpi-maintenance-count').textContent = maintenanceCount;

        // KPI 3: Garantia Próxima (90 dias)
        const today = new Date();
        const ninetyDays = new Date();
        ninetyDays.setDate(today.getDate() + 90);
        
        const warrantyAlertCount = machines.filter(m => {
            const endDate = new Date(m.warranty_end);
            return m.warranty_end && endDate >= today && endDate <= ninetyDays;
        }).length;
        document.getElementById('kpi-warranty-alert').textContent = warrantyAlertCount;
        
        // KPI 4: Custo Anual de Manutenção
        const annualCost = maintenanceLogs
            .filter(log => {
                const logDate = new Date(log.log_date);
                const oneYearAgo = new Date();
                oneYearAgo.setFullYear(today.getFullYear() - 1);
                return logDate >= oneYearAgo;
            })
            .reduce((sum, log) => sum + log.cost, 0);

        document.getElementById('kpi-annual-maintenance-cost').textContent = Renderer.formatCurrency(annualCost);

        // Widget: Alerta de Estoque Baixo
        const lowStockHtml = components
            .filter(c => c.quantity - c.allocated <= c.min_stock)
            .map(c => `<li>${c.name} <span>${c.quantity - c.allocated} restantes (Mín: ${c.min_stock})</span></li>`)
            .join('');
        document.getElementById('low-stock-components-list').innerHTML = lowStockHtml || '<li>Nenhum alerta de estoque.</li>';
        
        // Widget: Status de Manutenção por Setor
        const sectors = appInstance.getEntities('sectors');
        const sectorStatusHtml = sectors.map(sector => {
            const sectorMachines = machines.filter(m => m.sector_id === sector.id);
            const inMaintenance = sectorMachines.filter(m => m.status === 'Manutenção').length;
            return `<li>${sector.name} <span>${inMaintenance} em manutenção / ${sectorMachines.length} total</span></li>`;
        }).join('');
        document.getElementById('sector-maintenance-status').innerHTML = sectorStatusHtml || '<li>Nenhum setor cadastrado.</li>';
    }

    /**
     * Renderiza a lista de Máquinas.
     */
    static renderMachines(appInstance) {
        let machines = appInstance.getEntities('machines');
        const tbody = document.getElementById('machines-tbody');
        const filterText = document.getElementById('machine-filter').value.toLowerCase();
        const filterType = document.getElementById('type-filter').value;
        const filterRam = parseInt(document.getElementById('ram-filter').value);

        // 1. Filtragem
        machines = machines.filter(m => 
            (m.patrimony_tag.toLowerCase().includes(filterText) ||
             m.serial.toLowerCase().includes(filterText) ||
             m.current_user_name.toLowerCase().includes(filterText)) &&
            (filterType ? m.type === filterType : true) &&
            (filterRam ? m.ram >= filterRam : true)
        );

        // 2. Ordenação
        const sortState = appInstance.appState.sortState.machines;
        machines = Renderer.sortData(machines, sortState.column, sortState.direction);

        // 3. Renderização
        tbody.innerHTML = machines.map(m => {
            const sectorName = Renderer.getNameById('sectors', m.sector_id, appInstance.currentTenantId);
            const statusClass = m.status === 'Em Uso' ? 'success' : m.status === 'Manutenção' ? 'danger' : 'secondary';
            return `
                <tr>
                    <td><a href="#" onclick="app.showMachineDetails(${m.id})"><strong>${m.patrimony_tag}</strong></a></td>
                    <td>${m.type}</td>
                    <td>${sectorName}</td>
                    <td><span class="status-tag ${statusClass}">${m.status}</span></td>
                    <td>${m.current_user_name}</td>
                    <td class="actions">
                        <button class="icon-button secondary-button" title="Check-out" onclick="app.showCheckoutModal(${m.id})"><i class="fas fa-handshake"></i></button>
                        <button class="icon-button info-button" title="Editar" onclick="app.showMachineFormModal(${m.id})"><i class="fas fa-edit"></i></button>
                        <button class="icon-button danger-button" title="Excluir" onclick="if(confirm('Tem certeza que deseja excluir o ativo ${m.patrimony_tag}?')) app.deleteEntity('machines', ${m.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    /**
     * Renderiza a Visão Geral na tela de Detalhes da Máquina.
     */
    static renderMachineDetailsOverview(appInstance) {
        const machine = appInstance.getEntities('machines').find(m => m.id === appInstance.appState.currentMachineId);
        if (!machine) return;
        
        const overviewTab = document.getElementById('tab-overview');
        const sectorName = Renderer.getNameById('sectors', machine.sector_id, appInstance.currentTenantId);
        const statusClass = machine.status === 'Em Uso' ? 'success' : machine.status === 'Manutenção' ? 'danger' : 'secondary';
        
        document.getElementById('machine-details-title').textContent = `Detalhes: ${machine.patrimony_tag} - ${machine.type}`;

        overviewTab.innerHTML = `
            <div class="details-grid">
                <div class="details-block card">
                    <h4><i class="fas fa-desktop"></i> Informações do Ativo</h4>
                    <div class="detail-row"><label>Patrimônio:</label><span>${machine.patrimony_tag}</span></div>
                    <div class="detail-row"><label>Serial Number:</label><span>${machine.serial}</span></div>
                    <div class="detail-row"><label>Tipo:</label><span>${machine.type}</span></div>
                    <div class="detail-row"><label>Setor:</label><span>${sectorName}</span></div>
                    <div class="detail-row"><label>Fim da Garantia:</label><span>${machine.warranty_end || 'N/A'}</span></div>
                    <div class="detail-row"><label>Status:</label><span class="status-tag ${statusClass}">${machine.status}</span></div>
                    <div class="actions mt-10">
                        <button class="primary-button" onclick="app.showMachineFormModal(${machine.id})"><i class="fas fa-edit"></i> Editar Ativo</button>
                    </div>
                </div>

                <div class="details-block card">
                    <h4><i class="fas fa-user-tie"></i> Alocação Atual</h4>
                    <div class="detail-row"><label>Usuário/Local:</label><span><strong>${machine.current_user_name}</strong></span></div>
                    <div class="detail-row"><label>Data Check-in:</label><span>${machine.checkin_date || 'N/A'}</span></div>
                    <div class="detail-row"><label>RAM:</label><span>${machine.ram} GB</span></div>
                    <div class="detail-row"><label>CPU:</label><span>${machine.cpu || 'N/A'}</span></div>
                    <div class="detail-row"><label>OS:</label><span>${machine.os || 'N/A'}</span></div>
                    <div class="actions mt-10">
                        <button class="secondary-button" onclick="app.showCheckoutModal(${machine.id})"><i class="fas fa-handshake"></i> Nova Alocação</button>
                    </div>
                </div>
            </div>
        `;
    }
    
    static renderAllocatedComponents(appInstance) {
        const machineId = appInstance.appState.currentMachineId;
        const instances = appInstance.getEntities('componentInstances').filter(ci => ci.machine_id === machineId);
        const components = appInstance.getEntities('components');
        const componentSelect = document.getElementById('allocate-component-select');
        const componentsCountSpan = document.getElementById('components-count');
        
        componentsCountSpan.textContent = instances.length;

        // Atualiza a lista de componentes disponíveis no select
        componentSelect.innerHTML = '<option value="" disabled selected>Selecione um Componente</option>';
        components.forEach(c => {
            if (c.quantity > c.allocated) { 
                componentSelect.innerHTML += `<option value="${c.id}">${c.name} (${c.quantity - c.allocated} em estoque)</option>`;
            }
        });

        const list = document.getElementById('allocated-components-list');
        if (instances.length === 0) {
            list.innerHTML = '<p class="mt-15" style="color: var(--secondary-color);">Nenhum componente alocado a este ativo.</p>';
            return;
        }
        
        list.innerHTML = instances.map(ci => {
            const component = components.find(c => c.id === ci.component_id);
            const name = component ? component.name : 'Componente Removido';
            const serial = ci.serial;
            
            return `
                <li class="component-item">
                    <div class="component-details">
                        <span class="component-name">${name}</span>
                        <span class="component-serial">Serial: ${serial}</span>
                    </div>
                    <button class="icon-button danger-button" title="Desalocar" onclick="app.deallocateComponent(${ci.id})"><i class="fas fa-times"></i></button>
                </li>
            `;
        }).join('');
    }

    static renderMaintenanceLogs(appInstance) {
        const machineId = appInstance.appState.currentMachineId;
        const logs = appInstance.getEntities('maintenanceLogs')
            .filter(ml => ml.machine_id === machineId)
            .sort((a, b) => new Date(b.start_date) - new Date(a.start_date));

        const tbody = document.getElementById('maintenance-logs-tbody');

        if (logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--secondary-color);">Nenhum log de manutenção registrado.</td></tr>';
            return;
        }
        
        tbody.innerHTML = logs.map(log => {
            const statusClass = log.status === 'Manutenção' ? 'warning' : 'success';
            return `
                <tr>
                    <td>${log.start_date}</td>
                    <td>${log.end_date || 'Pendente'}</td>
                    <td><span class="status-tag ${statusClass}">${log.status}</span></td>
                    <td>${log.description}</td>
                    <td>${Renderer.formatCurrency(log.cost)}</td>
                </tr>
            `;
        }).join('');
    }

    static renderMachineHistory(appInstance) {
        const machineId = appInstance.appState.currentMachineId;
        const history = appInstance.getEntities('history')
            .filter(h => h.machine_id === machineId)
            .sort((a, b) => new Date(b.check_in_date) - new Date(a.check_in_date));

        const tbody = document.getElementById('machine-history-tbody');

        if (history.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: var(--secondary-color);">Nenhum histórico de alocação.</td></tr>';
            return;
        }

        tbody.innerHTML = history.map(h => {
            return `
                <tr>
                    <td>${h.user_name}</td>
                    <td>${h.check_in_date}</td>
                    <td>${h.check_out_date || 'Em Uso Atual'}</td>
                </tr>
            `;
        }).join('');
    }

    static renderSectors(appInstance) {
        let sectors = appInstance.getEntities('sectors');
        const tbody = document.getElementById('sectors-tbody');
        const filterText = document.getElementById('sector-filter').value.toLowerCase();
        
        sectors = sectors.filter(s => s.name.toLowerCase().includes(filterText));

        const sortState = appInstance.appState.sortState.sectors;
        sectors = Renderer.sortData(sectors, sortState.column, sortState.direction);

        tbody.innerHTML = sectors.map(s => {
            const attachedMachines = appInstance.getEntities('machines').filter(m => m.sector_id === s.id).length;
            return `
                <tr>
                    <td>${s.name}</td>
                    <td>${attachedMachines} ativos</td>
                    <td class="actions">
                        <button class="icon-button primary-button" title="Editar" onclick="app.showSectorFormModal(${s.id})"><i class="fas fa-edit"></i></button>
                        <button class="icon-button danger-button" title="Excluir" onclick="if(confirm('Tem certeza?')) app.deleteSector(${s.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }
    
    static renderSuppliers(appInstance) {
        let suppliers = appInstance.getEntities('suppliers');
        const tbody = document.getElementById('suppliers-tbody');
        const filterText = document.getElementById('supplier-filter').value.toLowerCase();

        suppliers = suppliers.filter(s => 
            s.name.toLowerCase().includes(filterText) ||
            s.contact.toLowerCase().includes(filterText)
        );

        const sortState = appInstance.appState.sortState.suppliers;
        suppliers = Renderer.sortData(suppliers, sortState.column, sortState.direction);

        tbody.innerHTML = suppliers.map(s => {
            return `
                <tr>
                    <td>${s.name}</td>
                    <td>${s.contact || 'N/A'}</td>
                    <td>${s.phone || 'N/A'}</td>
                    <td>${s.email || 'N/A'}</td>
                    <td class="actions">
                        <button class="icon-button primary-button" title="Editar" onclick="app.showSupplierFormModal(${s.id})"><i class="fas fa-edit"></i></button>
                        <button class="icon-button danger-button" title="Excluir" onclick="if(confirm('Tem certeza?')) app.deleteEntity('suppliers', ${s.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    static renderComponents(appInstance) {
        let components = appInstance.getEntities('components');
        const tbody = document.getElementById('components-tbody');
        const filterText = document.getElementById('component-filter').value.toLowerCase();
        const minStockFilter = document.getElementById('component-min-stock-filter').value;
        
        // 1. Filtragem
        components = components.filter(c => 
            c.name.toLowerCase().includes(filterText) &&
            (minStockFilter === 'low' ? (c.quantity - c.allocated <= c.min_stock && c.quantity - c.allocated > 0) : true) &&
            (minStockFilter === 'empty' ? (c.quantity - c.allocated <= 0) : true)
        );

        // 2. Ordenação
        const sortState = appInstance.appState.sortState.components;
        components = Renderer.sortData(components, sortState.column, sortState.direction);

        // 3. Renderização
        tbody.innerHTML = components.map(c => {
            const supplierName = Renderer.getNameById('suppliers', c.supplier_id, appInstance.currentTenantId);
            const available = c.quantity - c.allocated;
            const statusClass = available <= 0 ? 'danger' : available <= c.min_stock ? 'warning' : 'success';

            return `
                <tr>
                    <td><strong>${c.name}</strong></td>
                    <td><span class="status-tag ${statusClass}">${available} / ${c.quantity}</span></td>
                    <td>${c.allocated}</td>
                    <td>${c.min_stock}</td>
                    <td>${supplierName}</td>
                    <td>${Renderer.formatCurrency(c.cost)}</td>
                    <td class="actions">
                        <button class="icon-button primary-button" title="Editar" onclick="app.showComponentFormModal(${c.id})"><i class="fas fa-edit"></i></button>
                        <button class="icon-button danger-button" title="Excluir" onclick="if(confirm('Tem certeza?')) app.deleteEntity('components', ${c.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }
    
    /**
     * Renderiza as informações do usuário logado na tela de Configurações.
     */
    static renderUserSettings(appInstance) {
        const user = appInstance.loggedInUser;
        if (!user) return;

        // 1. Preenche a seção de Foto/Detalhes
        // Se photo_url for nula/vazia, usa um avatar padrão
        document.getElementById('current-profile-photo').src = user.photo_url || 'https://i.pravatar.cc/150?img=70';
        document.getElementById('user-display-name').textContent = user.full_name;
        document.getElementById('user-display-role').textContent = user.role;
        
        // 2. Preenche o Formulário de Dados Pessoais
        document.getElementById('user-id-settings').value = user.id;
        document.getElementById('user-full-name').value = user.full_name;
        document.getElementById('user-email').value = user.email;
        document.getElementById('user-bio').value = user.bio || '';

        // 3. Preenche Configurações do Tenant (Aba secundária)
        const tenant = DBService.db.tenants.find(t => t.id === appInstance.currentTenantId);
        document.getElementById('tenant-id-display-settings').textContent = appInstance.currentTenantId;
        document.getElementById('tenant-name').value = tenant ? tenant.name : '';
        document.getElementById('tenant-id-settings').value = appInstance.currentTenantId;


        // Limpa mensagens
        document.getElementById('photo-message').classList.add('hidden');
        document.getElementById('user-update-success').classList.add('hidden');
        document.getElementById('user-update-error').classList.add('hidden');
        document.getElementById('password-change-success').classList.add('hidden');
        document.getElementById('password-change-error').classList.add('hidden');
        document.getElementById('tenant-update-success').classList.add('hidden');
    }
}

// ====================================================================
// 3. APLICAÇÃO PRINCIPAL (AssetManagerApp)
// ====================================================================

/**
 * UTILS DE AJUSTE: Converter File Object para Base64 Data URL (Persistência)
 * @param {File} file - Objeto File do input.
 * @returns {Promise<string>} Promise que resolve com a string Base64.
 */
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        // Listener para quando a leitura do arquivo terminar
        reader.onload = () => resolve(reader.result);
        // Listener para erros
        reader.onerror = error => reject(error);
        
        // Inicia a leitura do arquivo como Data URL (Base64)
        reader.readAsDataURL(file);
    });
}


class AssetManagerApp {
    constructor() {
        DBService.load();
        this.loggedInUser = null;
        this.currentTenantId = null;
        this.appState = {
            sortState: {
                machines: { column: 'patrimony_tag', direction: 'asc' },
                sectors: { column: 'name', direction: 'asc' },
                suppliers: { column: 'name', direction: 'asc' },
                components: { column: 'name', direction: 'asc' }
            },
            currentMachineId: null,
            currentScreen: 'login-screen'
        };
        this.renderer = Renderer;
        this.setupEventListeners();
    }

    // --- UTILS E SESSÃO ---
    /** @returns {string} Hash simples da senha */
    hashPassword(password) {
        if (!password) return '';
        return btoa(password).slice(0, 15);
    }

    /**
     * Filtra e retorna entidades do tenant atual.
     * @param {string} entityName - Nome da entidade (ex: 'machines').
     * @returns {Array<object>} Lista de entidades.
     */
    getEntities(entityName) {
        if (!this.currentTenantId) return [];
        return DBService.db[entityName].filter(item => item.tenant_id === this.currentTenantId);
    }

    checkSession() {
        const storedUserId = sessionStorage.getItem('currentUserId');
        if (storedUserId) {
            const user = DBService.db.users.find(u => u.id === parseInt(storedUserId));
            if (user) {
                this.loggedInUser = user;
                this.currentTenantId = user.tenant_id;
                this.updateUIHeader();
                this.showScreen('dashboard-screen');
                document.getElementById('main-container').classList.remove('hidden');
                return;
            }
        }
        document.getElementById('main-container').classList.add('hidden');
        this.showScreen('login-screen');
    }

    updateUIHeader() {
        if (!this.loggedInUser || !this.currentTenantId) return;
        const tenant = DBService.db.tenants.find(t => t.id === this.currentTenantId);
        
        document.getElementById('tenant-name-display').textContent = tenant ? tenant.name : 'N/A';
        document.getElementById('tenant-id-display').textContent = `ID #${this.currentTenantId}`;
        document.getElementById('header-username').textContent = this.loggedInUser.full_name.split(' ')[0]; // Só o primeiro nome
        // Usa a photo_url do usuário ou um fallback
        document.getElementById('header-user-avatar').src = this.loggedInUser.photo_url || 'https://i.pravatar.cc/150?img=70'; 
        
        document.getElementById('main-header').classList.remove('hidden');
        document.getElementById('sidebar').classList.remove('hidden');
    }

    // --- CRUD GENÉRICO ---
    
    login(username, password) {
        const user = DBService.db.users.find(u => u.username === username);
        if (!user) return { success: false, message: "Usuário não encontrado." };
        if (user.password_hash !== this.hashPassword(password)) {
            return { success: false, message: "Senha incorreta." };
        }
        
        sessionStorage.setItem('currentUserId', user.id);
        this.loggedInUser = user;
        this.currentTenantId = user.tenant_id;
        return { success: true };
    }

    logout() {
        sessionStorage.removeItem('currentUserId');
        this.loggedInUser = null;
        this.currentTenantId = null;
        this.showScreen('login-screen');
        document.getElementById('main-header').classList.add('hidden');
        document.getElementById('sidebar').classList.add('hidden');
        // Garante que o ícone do menu volte ao normal
        document.getElementById('menu-toggle-icon')?.classList.remove('fa-times');
        document.getElementById('menu-toggle-icon')?.classList.add('fa-bars');
    }

    deleteEntity(entityName, id) {
        const list = DBService.db[entityName];
        const initialLength = list.length;
        DBService.db[entityName] = list.filter(e => e.id !== id);
        
        if (DBService.db[entityName].length < initialLength) {
            DBService.save();
            // Re-renderiza a tela apropriada
            switch(entityName) {
                case 'machines': this.renderer.renderMachines(this); break;
                case 'sectors': this.renderer.renderSectors(this); break;
                case 'suppliers': this.renderer.renderSuppliers(this); break;
                case 'components': this.renderer.renderComponents(this); break;
                case 'componentInstances': 
                    this.renderer.renderAllocatedComponents(this); 
                    // Atualiza o contador de alocação no componente
                    const component = this.getEntities('components').find(c => c.id === id); // Aqui a lógica seria mais complexa em um DB real
                    if(component) component.allocated--; // Simulação simples
                    DBService.save();
                    break;
            }
            return true;
        }
        return false;
    }

    saveEntity(entityName, data) {
        const list = DBService.db[entityName];
        if (data.id) {
            const index = list.findIndex(e => e.id === data.id);
            if (index !== -1) {
                // Atualiza
                Object.assign(list[index], data);
            }
        } else {
            // Cria novo
            data.id = DBService.generateId(entityName);
            data.tenant_id = this.currentTenantId;
            list.push(data);
        }
        DBService.save();
        return data;
    }

    // --- GESTÃO DE ENTIDADES ---

    registerTenant(tenantName, adminName, adminEmail, adminPassword) {
        if (DBService.db.users.some(u => u.email === adminEmail)) {
            return { success: false, message: "Email já cadastrado." };
        }
        if (adminPassword.length < 4) {
             return { success: false, message: "A senha deve ter no mínimo 4 caracteres." };
        }
        
        const newTenantId = DBService.generateId('tenants');
        DBService.db.tenants.push({ id: newTenantId, name: tenantName });

        const newUserId = DBService.generateId('users');
        DBService.db.users.push({
            id: newUserId,
            username: adminEmail,
            password_hash: this.hashPassword(adminPassword),
            role: 'Admin',
            full_name: adminName,
            email: adminEmail,
            tenant_id: newTenantId,
            photo_url: 'https://i.pravatar.cc/150?img=' + Math.floor(Math.random() * 70),
            bio: 'Admin inicial'
        });
        DBService.save();
        return { success: true };
    }

    deleteSector(id) {
        if (this.getEntities('machines').some(m => m.sector_id === id)) {
            alert('Não é possível excluir: Setor possui ativos atrelados.');
            return;
        }
        this.deleteEntity('sectors', id);
        this.renderer.renderSectors(this);
    }
    
    checkoutMachine(machineId, userName, date) {
        const machine = this.getEntities('machines').find(m => m.id === machineId);
        if (!machine) return false;

        // 1. Finaliza o registro de histórico anterior (Check-out)
        const historyEntry = this.getEntities('history').find(h => h.machine_id === machineId && h.check_out_date === null );
        if (historyEntry) historyEntry.check_out_date = date;

        // 2. Cria novo registro de histórico (Check-in)
        const newHistoryId = DBService.generateId('history');
        DBService.db.history.push({ 
            id: newHistoryId, 
            tenant_id: this.currentTenantId, 
            machine_id: machineId, 
            user_name: userName, 
            check_in_date: date, 
            check_out_date: null 
        });

        // 3. Atualiza a máquina
        machine.current_user_name = userName;
        machine.checkin_date = date;
        machine.status = 'Em Uso'; 

        DBService.save();
        return true;
    }
    
    allocateComponent(machineId, componentId, serial) {
        const component = this.getEntities('components').find(c => c.id === componentId);
        if (component && component.quantity > component.allocated) {
            const newInstanceId = DBService.generateId('componentInstances');
            DBService.db.componentInstances.push({
                id: newInstanceId,
                tenant_id: this.currentTenantId,
                machine_id: machineId,
                component_id: componentId,
                serial: serial || `N/A - Auto #${newInstanceId}`
            });
            
            component.allocated++;
            DBService.save();
            return { success: true };
        }
        return { success: false, message: 'Estoque insuficiente ou componente não encontrado.' };
    }

    deallocateComponent(instanceId) {
        const instance = this.getEntities('componentInstances').find(ci => ci.id === instanceId);
        if (!instance) return false;

        const component = this.getEntities('components').find(c => c.id === instance.component_id);
        if (component) component.allocated--;

        this.deleteEntity('componentInstances', instanceId);
        this.renderer.renderAllocatedComponents(this);
        return true;
    }

    saveMaintenanceLog(machineId, startDate, endDate, status, cost, description) {
        const machine = this.getEntities('machines').find(m => m.id === machineId);
        if (!machine) return false;

        const newLogId = DBService.generateId('maintenanceLogs');
        DBService.db.maintenanceLogs.push({
            id: newLogId,
            tenant_id: this.currentTenantId,
            machine_id: machineId,
            start_date: startDate,
            end_date: endDate,
            status: status,
            cost: parseFloat(cost),
            description: description,
            logged_by: this.loggedInUser.full_name,
            log_date: new Date().toISOString().split('T')[0]
        });

        // Atualiza o status da máquina
        machine.status = status;

        DBService.save();
        return true;
    }

    /**
     * Atualiza os dados de perfil do usuário logado.
     */
    updateUser(id, fullName, email, bio) {
        const user = DBService.db.users.find(u => u.id === id);
        if (user) {
            // Verifica se o novo email já existe para outro usuário (exceto o próprio)
            const emailExists = DBService.db.users.some(u => u.email === email && u.id !== id);
            if (emailExists) {
                return { success: false, message: "Este email já está sendo usado por outro usuário." };
            }
            
            user.full_name = fullName;
            user.email = email;
            user.bio = bio;
            user.username = email; // O username também é o email
            DBService.save();
            this.updateUIHeader(); // Atualiza nome no cabeçalho
            return { success: true };
        }
        return { success: false, message: 'Usuário não encontrado.' };
    }
    
    /**
     * Atualiza a foto de perfil com a URL Base64.
     */
    updateUserPhoto(id, newPhotoUrl) {
        const user = DBService.db.users.find(u => u.id === id);
        if (user) {
            user.photo_url = newPhotoUrl;
            DBService.save();
            this.updateUIHeader(); // Atualiza foto no cabeçalho
            return { success: true };
        }
        return { success: false, message: 'Usuário não encontrado.' };
    }

    changeUserPassword(id, currentPassword, newPassword) {
        const user = DBService.db.users.find(u => u.id === id);
        if (!user) return { success: false, message: 'Usuário não encontrado.' };
        if (user.password_hash !== this.hashPassword(currentPassword)) {
            return { success: false, message: 'Senha atual incorreta.' };
        }
        if (newPassword.length < 4) {
            return { success: false, message: 'A nova senha deve ter no mínimo 4 caracteres.' };
        }
        user.password_hash = this.hashPassword(newPassword);
        DBService.save();
        return { success: true };
    }

    updateTenantName(id, name) {
        const tenant = DBService.db.tenants.find(t => t.id === id);
        if (tenant) {
            tenant.name = name;
            DBService.save();
            this.updateUIHeader();
            return { success: true };
        }
        return { success: false, message: 'Tenant não encontrado.' };
    }

    // --- MANIPULADORES DE EVENTOS ---
    setupEventListeners() {
        document.getElementById('login-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            const errorDiv = document.getElementById('login-error');
            const result = this.login(username, password);
            if (result.success) {
                errorDiv.classList.add('hidden');
                this.checkSession();
            } else {
                errorDiv.textContent = result.message;
                errorDiv.classList.remove('hidden');
            }
        });

        document.getElementById('register-tenant-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const tenantName = document.getElementById('register-tenant-name').value;
            const adminName = document.getElementById('register-admin-name').value;
            const adminEmail = document.getElementById('register-admin-email').value;
            const adminPassword = document.getElementById('register-admin-password').value;
            const errorDiv = document.getElementById('register-tenant-error');
            const result = this.registerTenant(tenantName, adminName, adminEmail, adminPassword);
            if (!result.success) {
                errorDiv.textContent = result.message;
                errorDiv.classList.remove('hidden');
            } else {
                alert(`Tenant "${tenantName}" criado com sucesso! Faça login com ${adminEmail}.`);
                errorDiv.classList.add('hidden');
                this.showScreen('login-screen');
            }
        });

        // Listener de Filtros de Máquina (Exemplo de event listener mais limpo)
        document.getElementById('machines-list-screen')?.addEventListener('change', (e) => {
            if (e.target.id === 'machine-filter' || e.target.id === 'type-filter' || e.target.id === 'ram-filter') {
                this.renderer.renderMachines(this);
            }
        });

        // LISTENERS DE SUBMIT DE MODAIS
        document.getElementById('machine-form')?.addEventListener('submit', (e) => this.handleMachineFormSubmit(e));
        document.getElementById('sector-form')?.addEventListener('submit', (e) => this.handleSectorFormSubmit(e));
        document.getElementById('supplier-form')?.addEventListener('submit', (e) => this.handleSupplierFormSubmit(e));
        document.getElementById('component-form')?.addEventListener('submit', (e) => this.handleComponentFormSubmit(e));
        document.getElementById('checkout-form')?.addEventListener('submit', (e) => this.handleCheckoutFormSubmit(e));
        document.getElementById('maintenance-log-form')?.addEventListener('submit', (e) => this.handleMaintenanceLogFormSubmit(e));
        document.getElementById('allocate-component-form')?.addEventListener('submit', (e) => this.handleAllocateComponentFormSubmit(e));
        
        // NOVOS LISTENERS PARA CONFIGURAÇÕES
        document.getElementById('update-user-form')?.addEventListener('submit', (e) => this.handleUpdateUserFormSubmit(e));
        document.getElementById('change-password-form')?.addEventListener('submit', (e) => this.handleChangePasswordFormSubmit(e));
        document.getElementById('update-tenant-form')?.addEventListener('submit', (e) => this.handleUpdateTenantFormSubmit(e));

        // Listener para habilitação do botão de upload de foto
        document.getElementById('profile-photo-file')?.addEventListener('change', () => {
            const fileInput = document.getElementById('profile-photo-file');
            const uploadButton = document.getElementById('upload-photo-button');
            const photoMessageDiv = document.getElementById('photo-message');
            
            if (fileInput.files.length > 0) {
                uploadButton.disabled = false;
                photoMessageDiv.classList.add('hidden');
            } else {
                uploadButton.disabled = true;
            }
        });
        
        // Listener para o formulário de upload de foto
        document.getElementById('update-photo-form')?.addEventListener('submit', (e) => this.handleUpdatePhotoFormSubmit(e));

    }
    
    // --- MÉTODOS DE CONTROLE DE TELA/MODAL (COMPLETOS) ---

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => screen.classList.add('hidden'));
        document.getElementById(screenId)?.classList.remove('hidden');
        this.appState.currentScreen = screenId;

        // Atualiza o menu lateral
        document.querySelectorAll('#sidebar nav a').forEach(link => link.classList.remove('active'));
        document.querySelector(`#sidebar nav a[data-screen="${screenId}"]`)?.classList.add('active');
        
        // Esconde a barra lateral no mobile
        if (window.innerWidth <= 768) {
            document.getElementById('main-container').classList.remove('show-sidebar');
            // Garante que o ícone do menu volte ao normal
            const icon = document.getElementById('menu-toggle-icon');
            if (icon) {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        }

        // Renderização de tela
        if (screenId === 'dashboard-screen') this.renderer.renderDashboard(this);
        if (screenId === 'machines-list-screen') this.renderer.renderMachines(this);
        if (screenId === 'sectors-screen') this.renderer.renderSectors(this);
        if (screenId === 'suppliers-screen') this.renderer.renderSuppliers(this);
        if (screenId === 'components-screen') this.renderer.renderComponents(this);
        if (screenId === 'settings-screen') this.showSettingsTab('user-settings-tab');
    }

    showMachineDetails(machineId) {
        this.appState.currentMachineId = machineId;
        this.renderer.renderMachineDetailsOverview(this);
        this.showScreen('machine-details-screen');
        this.showTab('tab-overview'); // Define o primeiro tab como ativo
    }

    showTab(tabId) {
        const tabs = document.querySelectorAll('#machine-details-screen .tab-content');
        tabs.forEach(tab => tab.classList.add('hidden'));
        const targetTab = document.getElementById(tabId);
        if (targetTab) targetTab.classList.remove('hidden');

        const buttons = document.querySelectorAll('.tab-buttons button');
        buttons.forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.querySelector(`.tab-buttons button[onclick*="${tabId}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        // Renderizações específicas de aba
        if (tabId === 'tab-components') this.renderer.renderAllocatedComponents(this);
        if (tabId === 'tab-maintenance') this.renderer.renderMaintenanceLogs(this);
        if (tabId === 'tab-history') this.renderer.renderMachineHistory(this);
    }
    
    showSettingsTab(tabId) {
        const tabs = document.querySelectorAll('#settings-screen .settings-tab');
        tabs.forEach(tab => tab.classList.add('hidden'));
        const targetTab = document.getElementById(tabId);
        if (targetTab) targetTab.classList.remove('hidden');

        const buttons = document.querySelectorAll('#settings-screen .tab-buttons button');
        buttons.forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.querySelector(`#settings-screen .tab-buttons button[onclick*="${tabId}"]`);
        if (activeBtn) activeBtn.classList.add('active');
        
        // Renderização da aba de configurações do usuário
        if (tabId === 'user-settings-tab') this.renderer.renderUserSettings(this);
    }

    handleSort(entityName, column) {
        const state = this.appState.sortState[entityName];
        if (state.column === column) {
            state.direction = state.direction === 'asc' ? 'desc' : 'asc';
        } else {
            state.column = column;
            state.direction = 'asc';
        }
        
        // Remove e adiciona as classes de ordenação
        document.querySelectorAll(`#${entityName}-screen th`).forEach(th => th.classList.remove('sort-asc', 'sort-desc'));
        const thElement = document.querySelector(`#${entityName}-screen th[onclick*="'${column}'"]`);
        if (thElement) {
            thElement.classList.add(state.direction === 'asc' ? 'sort-asc' : 'sort-desc');
        }

        switch(entityName) {
            case 'machines': this.renderer.renderMachines(this); break;
            case 'sectors': this.renderer.renderSectors(this); break;
            case 'suppliers': this.renderer.renderSuppliers(this); break;
            case 'components': this.renderer.renderComponents(this); break;
        }
    }
    
    // --- CONTROLE DE MODAL E UTILS DE POPULAÇÃO ---
    
    hideModal(id) {
        document.getElementById(id).classList.add('hidden');
    }

    showModal(id) {
        document.getElementById(id).classList.remove('hidden');
    }
    
    /**
     * Helper para popular selects com entidades filtradas por tenant.
     */
    populateSelect(selectElement, entityName, idToSelect = null, defaultOptionText = "Selecione") {
        selectElement.innerHTML = `<option value="" disabled ${idToSelect === null ? 'selected' : ''}>${defaultOptionText}</option>`;
        this.getEntities(entityName).forEach(item => {
            const option = document.createElement('option');
            option.value = item.id;
            option.textContent = item.name;
            if (item.id === idToSelect) {
                option.selected = true;
            }
            selectElement.appendChild(option);
        });
    }

    showMachineFormModal(id = null) {
        this.showModal('machine-form-modal');
        const form = document.getElementById('machine-form');
        const title = document.getElementById('machine-modal-title');
        const sectorSelect = document.getElementById('machine-sector');
        
        form.reset();
        document.getElementById('machine-id').value = '';

        // Preenche o Select de Setores (Dependência)
        this.populateSelect(sectorSelect, 'sectors', null, "Selecione o Setor");

        if (id) {
            title.textContent = 'Editar Ativo';
            const machine = this.getEntities('machines').find(m => m.id === id);
            if (machine) {
                document.getElementById('machine-id').value = machine.id;
                document.getElementById('machine-patrimony-tag').value = machine.patrimony_tag;
                document.getElementById('machine-serial').value = machine.serial;
                document.getElementById('machine-type').value = machine.type;
                document.getElementById('machine-cpu').value = machine.cpu || '';
                document.getElementById('machine-ram').value = machine.ram;
                document.getElementById('machine-os').value = machine.os || '';
                document.getElementById('machine-warranty-end').value = machine.warranty_end || '';
                
                // Seleciona o setor correto
                this.populateSelect(sectorSelect, 'sectors', machine.sector_id, "Selecione o Setor");
            }
        } else {
            title.textContent = 'Adicionar Novo Ativo';
        }
    }

    showSectorFormModal(id = null) {
        this.showModal('sector-form-modal');
        const form = document.getElementById('sector-form');
        const title = document.getElementById('sector-modal-title');
        
        form.reset();
        document.getElementById('sector-id').value = '';

        if (id) {
            title.textContent = 'Editar Setor';
            const sector = this.getEntities('sectors').find(s => s.id === id);
            if (sector) {
                document.getElementById('sector-id').value = sector.id;
                document.getElementById('sector-name').value = sector.name;
            }
        } else {
            title.textContent = 'Adicionar Novo Setor';
        }
    }

    showSupplierFormModal(id = null) {
        this.showModal('supplier-form-modal');
        const form = document.getElementById('supplier-form');
        const title = document.getElementById('supplier-modal-title');
        
        form.reset();
        document.getElementById('supplier-id').value = '';

        if (id) {
            title.textContent = 'Editar Fornecedor';
            const supplier = this.getEntities('suppliers').find(s => s.id === id);
            if (supplier) {
                document.getElementById('supplier-id').value = supplier.id;
                document.getElementById('supplier-name').value = supplier.name;
                document.getElementById('supplier-contact').value = supplier.contact || '';
                document.getElementById('supplier-phone').value = supplier.phone || '';
                document.getElementById('supplier-email').value = supplier.email || '';
            }
        } else {
            title.textContent = 'Adicionar Novo Fornecedor';
        }
    }

    showComponentFormModal(id = null) {
        this.showModal('component-form-modal');
        const form = document.getElementById('component-form');
        const title = document.getElementById('component-modal-title');
        const supplierSelect = document.getElementById('component-supplier');
        
        // Limpa
        form.reset();
        document.getElementById('component-id').value = '';
        
        // CORREÇÃO: Preenche o Select de Fornecedores com dados atualizados
        this.populateSelect(supplierSelect, 'suppliers', null, "Selecione o Fornecedor");
        
        if (id) {
            title.textContent = 'Editar Componente';
            const component = this.getEntities('components').find(c => c.id === id);
            if (component) {
                document.getElementById('component-id').value = component.id;
                document.getElementById('component-name').value = component.name;
                document.getElementById('component-quantity').value = component.quantity;
                document.getElementById('component-min-stock').value = component.min_stock;
                document.getElementById('component-cost').value = component.cost;
                
                // Seleciona o fornecedor correto
                this.populateSelect(supplierSelect, 'suppliers', component.supplier_id, "Selecione o Fornecedor");
            }
        } else {
            title.textContent = 'Adicionar Novo Componente';
        }
    }
    
    showCheckoutModal(machineId) {
        this.showModal('checkout-modal');
        const machine = this.getEntities('machines').find(m => m.id === machineId);
        if (machine) {
            document.getElementById('checkout-machine-id').value = machineId;
            document.getElementById('checkout-modal-title').textContent = `Alocar Ativo: ${machine.patrimony_tag}`;
            document.getElementById('checkout-user-name').value = machine.current_user_name === 'Estoque' ? '' : machine.current_user_name;
            document.getElementById('checkout-date').value = new Date().toISOString().split('T')[0];
        }
    }

    showMachineMaintenanceModal(machineId) {
        this.showModal('maintenance-log-modal');
        const form = document.getElementById('maintenance-log-form');
        const machine = this.getEntities('machines').find(m => m.id === machineId);
        
        form.reset();
        
        if (machine) {
            document.getElementById('maintenance-machine-id').value = machineId;
            document.getElementById('maintenance-log-modal-title').textContent = `Novo Log: ${machine.patrimony_tag}`;
            document.getElementById('maintenance-start-date').value = new Date().toISOString().split('T')[0];
            document.getElementById('maintenance-cost').value = '0.00';
            document.getElementById('maintenance-status').value = 'Manutenção';
        }
    }

    // --- HANDLERS DE FORMULÁRIO ---
    
    handleMachineFormSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('machine-id').value ? parseInt(document.getElementById('machine-id').value) : null;
        const machineData = {
            id,
            patrimony_tag: document.getElementById('machine-patrimony-tag').value.trim(),
            serial: document.getElementById('machine-serial').value.trim(),
            type: document.getElementById('machine-type').value,
            sector_id: parseInt(document.getElementById('machine-sector').value),
            cpu: document.getElementById('machine-cpu').value.trim(),
            ram: parseInt(document.getElementById('machine-ram').value),
            os: document.getElementById('machine-os').value.trim(),
            warranty_end: document.getElementById('machine-warranty-end').value || null,
            // Mantém status e user_name se for edição e não for fornecido
            status: id ? this.getEntities('machines').find(m => m.id === id).status : 'Em Estoque',
            current_user_name: id ? this.getEntities('machines').find(m => m.id === id).current_user_name : 'Estoque'
        };
        this.saveEntity('machines', machineData);
        this.hideModal('machine-form-modal');
        this.renderer.renderMachines(this);
        this.renderer.renderDashboard(this); // Atualiza KPIs
    }

    handleSectorFormSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('sector-id').value ? parseInt(document.getElementById('sector-id').value) : null;
        const sectorData = {
            id,
            name: document.getElementById('sector-name').value.trim()
        };
        this.saveEntity('sectors', sectorData);
        this.hideModal('sector-form-modal');
        this.renderer.renderSectors(this);
        this.renderer.renderDashboard(this); // Atualiza KPIs
    }

    handleSupplierFormSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('supplier-id').value ? parseInt(document.getElementById('supplier-id').value) : null;
        const supplierData = {
            id,
            name: document.getElementById('supplier-name').value.trim(),
            contact: document.getElementById('supplier-contact').value.trim(),
            phone: document.getElementById('supplier-phone').value.trim(),
            email: document.getElementById('supplier-email').value.trim()
        };
        this.saveEntity('suppliers', supplierData);
        this.hideModal('supplier-form-modal');
        // Este é o método que garante que a lista de fornecedores é re-renderizada
        this.renderer.renderSuppliers(this);
    }

    handleComponentFormSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('component-id').value ? parseInt(document.getElementById('component-id').value) : null;
        const supplierId = document.getElementById('component-supplier').value ? parseInt(document.getElementById('component-supplier').value) : null;
        
        // Validação básica para garantir que um fornecedor foi selecionado
        if (!supplierId) {
            alert("Selecione um fornecedor para o componente.");
            return;
        }
        
        const componentData = {
            id,
            name: document.getElementById('component-name').value.trim(),
            quantity: parseInt(document.getElementById('component-quantity').value),
            min_stock: parseInt(document.getElementById('component-min-stock').value),
            cost: parseFloat(document.getElementById('component-cost').value),
            supplier_id: supplierId,
            allocated: id ? this.getEntities('components').find(c => c.id === id).allocated : 0 // Mantém alocação na edição
        };
        this.saveEntity('components', componentData);
        this.hideModal('component-form-modal');
        this.renderer.renderComponents(this);
        this.renderer.renderDashboard(this); // Atualiza KPIs
    }

    handleCheckoutFormSubmit(e) {
        e.preventDefault();
        const machineId = parseInt(document.getElementById('checkout-machine-id').value);
        const userName = document.getElementById('checkout-user-name').value.trim();
        const date = document.getElementById('checkout-date').value;
        this.checkoutMachine(machineId, userName, date);
        this.hideModal('checkout-modal');
        this.showMachineDetails(machineId);
        this.renderer.renderMachines(this);
        this.renderer.renderDashboard(this); // Atualiza KPIs
    }

    handleMaintenanceLogFormSubmit(e) {
        e.preventDefault();
        const machineId = parseInt(document.getElementById('maintenance-machine-id').value);
        const startDate = document.getElementById('maintenance-start-date').value;
        const endDate = document.getElementById('maintenance-end-date').value || null;
        const status = document.getElementById('maintenance-status').value;
        const cost = document.getElementById('maintenance-cost').value;
        const description = document.getElementById('maintenance-description').value;
        this.saveMaintenanceLog(machineId, startDate, endDate, status, cost, description);
        this.hideModal('maintenance-log-modal');
        this.showMachineDetails(machineId);
        this.renderer.renderMachines(this);
        this.renderer.renderDashboard(this); // Atualiza KPIs
    }

    handleAllocateComponentFormSubmit(e) {
        e.preventDefault();
        const machineId = this.appState.currentMachineId;
        const componentId = parseInt(document.getElementById('allocate-component-select').value);
        const serial = document.getElementById('allocate-component-serial').value.trim();
        const errorDiv = document.getElementById('allocate-error');
        
        const result = this.allocateComponent(machineId, componentId, serial);
        
        if (result.success) {
            document.getElementById('allocate-component-form').reset();
            errorDiv.classList.add('hidden');
            this.renderer.renderAllocatedComponents(this);
            this.renderer.renderComponents(this); // Atualiza estoque na tela de componentes
            this.renderer.renderDashboard(this); // Atualiza KPIs
        } else {
            errorDiv.textContent = result.message;
            errorDiv.classList.remove('hidden');
        }
    }

    handleUpdateUserFormSubmit(e) {
        e.preventDefault();
        const id = parseInt(document.getElementById('user-id-settings').value);
        const fullName = document.getElementById('user-full-name').value.trim();
        const email = document.getElementById('user-email').value.trim();
        const bio = document.getElementById('user-bio').value.trim();
        
        const successDiv = document.getElementById('user-update-success');
        const errorDiv = document.getElementById('user-update-error');

        const result = this.updateUser(id, fullName, email, bio);
        
        if (result.success) {
            successDiv.textContent = 'Perfil atualizado com sucesso!';
            successDiv.classList.remove('hidden');
            errorDiv.classList.add('hidden');
        } else {
            errorDiv.textContent = result.message;
            errorDiv.classList.remove('hidden');
            successDiv.classList.add('hidden');
        }
        
        this.renderer.renderUserSettings(this); // Re-renderiza a aba para atualizar o nome exibido
    }

    async handleUpdatePhotoFormSubmit(e) {
        e.preventDefault();
        const fileInput = document.getElementById('profile-photo-file');
        const uploadButton = document.getElementById('upload-photo-button');
        const photoMessageDiv = document.getElementById('photo-message');
        
        if (fileInput.files.length === 0) {
            photoMessageDiv.textContent = 'Por favor, selecione uma imagem.';
            photoMessageDiv.classList.remove('hidden');
            photoMessageDiv.classList.remove('success-message');
            photoMessageDiv.classList.add('error-message');
            return;
        }

        const file = fileInput.files[0];
        const userId = this.loggedInUser.id;

        try {
            // 1. Converte o arquivo em Base64
            const newPhotoUrl = await fileToBase64(file);
            
            // 2. Salva o Base64 no DB (LocalStorage)
            const result = this.updateUserPhoto(userId, newPhotoUrl);
            
            if (result.success) {
                photoMessageDiv.textContent = 'Foto de perfil atualizada com sucesso!';
                photoMessageDiv.classList.remove('hidden');
                photoMessageDiv.classList.remove('error-message');
                photoMessageDiv.classList.add('success-message');
                
                this.renderer.renderUserSettings(this); // Atualiza a imagem na tela de configurações
                
                // Reseta o input de arquivo e o botão
                fileInput.value = '';
                uploadButton.disabled = true;
            } else {
                throw new Error(result.message || 'Erro desconhecido ao salvar.');
            }
        } catch (error) {
             photoMessageDiv.textContent = `Erro ao processar a imagem: ${error.message || 'Falha na leitura do arquivo.'}`;
             photoMessageDiv.classList.remove('hidden');
             photoMessageDiv.classList.remove('success-message');
             photoMessageDiv.classList.add('error-message');
             uploadButton.disabled = true;
        }
    }

    handleChangePasswordFormSubmit(e) {
        e.preventDefault();
        const currentPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        const successDiv = document.getElementById('password-change-success');
        const errorDiv = document.getElementById('password-change-error');

        if (newPassword !== confirmPassword) {
            errorDiv.textContent = 'A nova senha e a confirmação não coincidem.';
            errorDiv.classList.remove('hidden');
            successDiv.classList.add('hidden');
            return;
        }

        const result = this.changeUserPassword(this.loggedInUser.id, currentPassword, newPassword);
        
        if (result.success) {
            successDiv.textContent = 'Senha alterada com sucesso! Você precisará logar novamente na próxima sessão.';
            successDiv.classList.remove('hidden');
            errorDiv.classList.add('hidden');
            document.getElementById('change-password-form').reset();
        } else {
            errorDiv.textContent = result.message;
            errorDiv.classList.remove('hidden');
            successDiv.classList.add('hidden');
        }
    }

    handleUpdateTenantFormSubmit(e) {
        e.preventDefault();
        const tenantId = parseInt(document.getElementById('tenant-id-settings').value);
        const tenantName = document.getElementById('tenant-name').value.trim();
        const successDiv = document.getElementById('tenant-update-success');

        const result = this.updateTenantName(tenantId, tenantName);
        
        if (result.success) {
            successDiv.textContent = 'Nome do Tenant atualizado com sucesso!';
            successDiv.classList.remove('hidden');
        }
    }
}

// Inicialização da Aplicação
const app = new AssetManagerApp();
document.addEventListener('DOMContentLoaded', () => {
    app.checkSession();
});

// Tornando métodos de UI globais para uso no onclick do HTML
window.app = app;

/**
 * CORREÇÃO: Função completa para alternar a sidebar e o ícone do menu (hambúrguer <-> X)
 */
window.toggleSidebar = () => {
    const mainContainer = document.getElementById('main-container');
    const icon = document.getElementById('menu-toggle-icon');

    // 1. Alterna a classe principal (mantendo o funcionamento da barra lateral)
    mainContainer.classList.toggle('show-sidebar');

    // 2. Lógica de Alternância do Ícone
    if (icon) {
        if (mainContainer.classList.contains('show-sidebar')) {
            // Menu aberto: remove fa-bars e adiciona fa-times (X)
            icon.classList.remove('fa-bars');
            icon.classList.add('fa-times');
        } else {
            // Menu fechado: remove fa-times e adiciona fa-bars (hambúrguer)
            icon.classList.remove('fa-times');
            icon.classList.add('fa-bars');
        }
    }
};

window.showScreen = (screenId) => app.showScreen(screenId);
window.showMachineDetails = (machineId) => app.showMachineDetails(machineId);
window.showTab = (tabId) => app.showTab(tabId);
window.showSettingsTab = (tabId) => app.showSettingsTab(tabId);
window.handleSort = (entityName, column) => app.handleSort(entityName, column);
window.logout = () => app.logout();

// Expor modais para uso em onclick
window.hideModal = (id) => app.hideModal(id);
window.showMachineFormModal = (id) => app.showMachineFormModal(id);
window.showSectorFormModal = (id) => app.showSectorFormModal(id);
window.showSupplierFormModal = (id) => app.showSupplierFormModal(id);
window.showComponentFormModal = (id) => app.showComponentFormModal(id);
window.showCheckoutModal = (id) => app.showCheckoutModal(id);
window.showMachineMaintenanceModal = (id) => app.showMachineMaintenanceModal(id);
window.deallocateComponent = (id) => app.deallocateComponent(id);