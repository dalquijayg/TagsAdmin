const { connectionString } = require('../Conexion/Conexion');
const Swal = require('sweetalert2');

// Variables globales
let generalChartInstance = null;
let productsChartInstance = null;
let usersChartInstance = null;
let currentDateFrom = null;
let currentDateTo = null;

// ========================
// INICIALIZACIÓN
// ========================
document.addEventListener('DOMContentLoaded', () => {
    // Verificar autenticación
    checkAuthentication();
    
    // Cargar información del usuario
    loadUserInfo();
    
    // Mostrar fecha actual
    displayCurrentDate();
    
    // Inicializar eventos
    initializeEvents();
    
    // Establecer fechas por defecto (último mes)
    setDefaultChartDates();
    
    // Cargar datos del dashboard
    loadDashboardData();
});

// ========================
// AUTENTICACIÓN
// ========================
function checkAuthentication() {
    const userData = localStorage.getItem('userData');
    if (!userData) {
        window.location.href = '../Vistas/Login.html';
        return;
    }
}

function loadUserInfo() {
    const userData = JSON.parse(localStorage.getItem('userData'));
    if (userData) {
        document.getElementById('userName').textContent = userData.NombreCompleto || 'Usuario';
        document.getElementById('userRole').textContent = 'Administrador';
    }
}

// ========================
// FECHA ACTUAL
// ========================
function displayCurrentDate() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    const dateString = now.toLocaleDateString('es-ES', options);
    document.getElementById('currentDate').textContent = dateString;
}

// ========================
// EVENTOS
// ========================
function initializeEvents() {
    // Toggle sidebar
    const toggleBtn = document.getElementById('toggleSidebar');
    const sidebar = document.getElementById('sidebar');
    toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
    });
    
    // Toggle sidebar móvil
    const mobileToggle = document.getElementById('mobileToggle');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    mobileToggle.addEventListener('click', () => {
        sidebar.classList.add('active');
        sidebarOverlay.classList.add('active');
    });
    
    sidebarOverlay.addEventListener('click', () => {
        sidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
    });
    
    // Menú items - toggle submenu
    const menuItems = document.querySelectorAll('.menu-item.has-submenu > .menu-link');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const parent = item.parentElement;
            parent.classList.toggle('active');
        });
    });
    
    // Navegación de secciones
    const allMenuLinks = document.querySelectorAll('[data-section]');
    allMenuLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('data-section');
            
            // Si es "ver-solicitudes", abrir ventana de Electron
            if (section === 'ver-solicitudes') {
                const { ipcRenderer } = require('electron');
                ipcRenderer.send('open_solicitar_etiqueta');
                
                // Cerrar sidebar en móvil
                if (window.innerWidth <= 1024) {
                    sidebar.classList.remove('active');
                    sidebarOverlay.classList.remove('active');
                }
                return;
            }
            
            navigateToSection(section);
            
            // Cerrar sidebar en móvil
            if (window.innerWidth <= 1024) {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
            }
        });
    });
    
    // Filtros de gráficas
    document.getElementById('applyChartFiltersBtn').addEventListener('click', applyChartFilters);
    document.getElementById('resetChartFiltersBtn').addEventListener('click', resetChartFilters);
    
    // Botón de cerrar sesión
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    // Botones de Ver Solicitudes
    document.getElementById('refreshBtn').addEventListener('click', loadAllRequests);
    document.getElementById('searchBtn').addEventListener('click', searchByDate);
    
    // Botones de Reportes
    document.getElementById('generateReportBtn').addEventListener('click', generateReport);
    document.getElementById('exportReportBtn').addEventListener('click', exportReport);
}

// ========================
// NAVEGACIÓN
// ========================
function navigateToSection(sectionName) {
    // Ocultar todas las secciones
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Mostrar sección seleccionada
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Actualizar título
    const titles = {
        'dashboard': 'Dashboard',
        'ver-solicitudes': 'Ver Solicitudes',
        'reporte-etiquetas': 'Reporte de Etiquetas'
    };
    document.getElementById('pageTitle').textContent = titles[sectionName] || 'Dashboard';
    
    // Remover active de todos los menu items
    document.querySelectorAll('.menu-item').forEach(item => {
        if (!item.classList.contains('has-submenu')) {
            item.classList.remove('active');
        }
    });
    
    // Agregar active al item correspondiente
    const activeLink = document.querySelector(`[data-section="${sectionName}"]`);
    if (activeLink) {
        const parentLi = activeLink.closest('.menu-item');
        if (parentLi) {
            parentLi.classList.add('active');
        }
    }
    
    // Cargar datos según la sección
    if (sectionName === 'ver-solicitudes') {
        loadAllRequests();
    } else if (sectionName === 'dashboard') {
        loadDashboardData();
    }
}

// ========================
// FECHAS DE FILTROS
// ========================
function setDefaultChartDates() {
    const today = new Date();
    const oneMonthAgo = new Date(today);
    oneMonthAgo.setMonth(today.getMonth() - 1);
    
    const formatDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    currentDateFrom = formatDate(oneMonthAgo);
    currentDateTo = formatDate(today);
    
    document.getElementById('chartDateFrom').value = currentDateFrom;
    document.getElementById('chartDateTo').value = currentDateTo;
    
    updatePeriodTexts();
}

function updatePeriodTexts() {
    const from = new Date(currentDateFrom);
    const to = new Date(currentDateTo);
    
    const formatOptions = { day: '2-digit', month: 'short', year: 'numeric' };
    const fromText = from.toLocaleDateString('es-ES', formatOptions);
    const toText = to.toLocaleDateString('es-ES', formatOptions);
    
    const periodText = `${fromText} - ${toText}`;
    
    document.getElementById('generalPeriodText').textContent = periodText;
    document.getElementById('productsPeriodText').textContent = periodText;
    document.getElementById('usersPeriodText').textContent = periodText;
}

function applyChartFilters() {
    const dateFrom = document.getElementById('chartDateFrom').value;
    const dateTo = document.getElementById('chartDateTo').value;
    
    if (!dateFrom || !dateTo) {
        Swal.fire({
            icon: 'warning',
            title: 'Fechas requeridas',
            text: 'Por favor selecciona ambas fechas',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    if (new Date(dateFrom) > new Date(dateTo)) {
        Swal.fire({
            icon: 'warning',
            title: 'Rango inválido',
            text: 'La fecha inicial no puede ser mayor a la fecha final',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    currentDateFrom = dateFrom;
    currentDateTo = dateTo;
    
    updatePeriodTexts();
    loadDashboardData();
}

function resetChartFilters() {
    setDefaultChartDates();
    loadDashboardData();
}

// ========================
// CARGAR DATOS DEL DASHBOARD
// ========================
async function loadDashboardData() {
    try {
        const connection = await connectionString();
        
        // Consulta para solicitudes del día (para las tarjetas de resumen)
        const todayRequests = await connection.query(`
            SELECT
                etiquetas_impresas.Upc,
                usuarios.NombreCompleto,
                etiquetas_impresas.CantidadImpresa as CantidadSolicitada,
                etiquetas_impresas.PrecioAlMomento AS Precio,
                etiquetas_impresas.FechaHoraImpresion AS FechaSolicitud,
                etiquetas_impresas.Estado
            FROM
                etiquetas_impresas
            INNER JOIN
                usuarios ON etiquetas_impresas.UsuarioId = usuarios.Id
            WHERE
                DATE(etiquetas_impresas.FechaHoraImpresion) = CURDATE()
            ORDER BY
                etiquetas_impresas.FechaHoraImpresion DESC
        `);
        
        // Consulta para datos de gráficas con rango de fechas
        const rangeRequests = await connection.query(`
            SELECT
                etiquetas_impresas.Upc,
                productos.DescLarga,
                usuarios.NombreCompleto,
                etiquetas_impresas.CantidadImpresa as CantidadSolicitada,
                etiquetas_impresas.Estado
            FROM
                etiquetas_impresas
            INNER JOIN
                usuarios ON etiquetas_impresas.UsuarioId = usuarios.Id
            INNER JOIN
                productos ON etiquetas_impresas.Upc = productos.Upc
            WHERE
                DATE(etiquetas_impresas.FechaHoraImpresion) BETWEEN ? AND ?
            ORDER BY
                etiquetas_impresas.FechaHoraImpresion DESC
        `, [currentDateFrom, currentDateTo]);
        
        await connection.close();
        
        // Actualizar estadísticas (basadas en hoy)
        updateStatistics(todayRequests);
        
        // Actualizar gráficas (basadas en rango de fechas)
        updateGeneralChart(rangeRequests);
        updateProductsChart(rangeRequests);
        updateUsersChart(rangeRequests);
        
    } catch (error) {
        console.error('Error cargando datos del dashboard:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se pudieron cargar los datos del dashboard',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}

// ========================
// ACTUALIZAR ESTADÍSTICAS
// ========================
function updateStatistics(requests) {
    const pending = requests.filter(r => r.Estado === 0).length;
    const completed = requests.filter(r => r.Estado === 1).length;
    const totalLabels = requests.reduce((sum, r) => sum + r.CantidadSolicitada, 0);
    const todayCount = requests.length;
    
    document.getElementById('pendingCount').textContent = pending;
    document.getElementById('completedCount').textContent = completed;
    document.getElementById('totalLabels').textContent = totalLabels;
    document.getElementById('todayCount').textContent = todayCount;
}

// ========================
// GRÁFICA GENERAL (PIE/DONUT)
// ========================
function updateGeneralChart(requests) {
    const ctx = document.getElementById('generalChart').getContext('2d');
    
    const pending = requests.filter(r => r.Estado === 0).length;
    const completed = requests.filter(r => r.Estado === 1).length;
    
    if (generalChartInstance) {
        generalChartInstance.destroy();
    }
    
    generalChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Pendientes', 'Completadas'],
            datasets: [{
                label: 'Solicitudes',
                data: [pending, completed],
                backgroundColor: [
                    'rgba(243, 156, 18, 0.8)',
                    'rgba(39, 174, 96, 0.8)'
                ],
                borderColor: [
                    '#F39C12',
                    '#27AE60'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#E0E0E0',
                        padding: 15,
                        font: {
                            size: 13
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    },
                    backgroundColor: 'rgba(45, 45, 68, 0.95)',
                    titleColor: '#E0E0E0',
                    bodyColor: '#E0E0E0',
                    borderColor: '#E74C3C',
                    borderWidth: 1,
                    padding: 12
                }
            }
        }
    });
}

// ========================
// GRÁFICA DE PRODUCTOS MÁS SOLICITADOS
// ========================
function updateProductsChart(requests) {
    const ctx = document.getElementById('productsChart').getContext('2d');
    const noDataDiv = document.getElementById('productsNoData');
    const canvas = document.getElementById('productsChart');
    
    // Agrupar por producto y sumar cantidades
    const productsMap = {};
    
    requests.forEach(request => {
        const upc = request.Upc;
        const description = request.DescLarga;
        const quantity = request.CantidadSolicitada;
        
        if (!productsMap[upc]) {
            productsMap[upc] = {
                description: description,
                totalQuantity: 0
            };
        }
        
        productsMap[upc].totalQuantity += quantity;
    });
    
    // Convertir a array y ordenar por cantidad
    const productsArray = Object.keys(productsMap).map(upc => ({
        upc: upc,
        description: productsMap[upc].description,
        totalQuantity: productsMap[upc].totalQuantity
    }));
    
    productsArray.sort((a, b) => b.totalQuantity - a.totalQuantity);
    
    // Tomar los top 10
    const top10Products = productsArray.slice(0, 10);
    
    if (top10Products.length === 0) {
        noDataDiv.style.display = 'flex';
        canvas.style.display = 'none';
        if (productsChartInstance) {
            productsChartInstance.destroy();
            productsChartInstance = null;
        }
        return;
    }
    
    noDataDiv.style.display = 'none';
    canvas.style.display = 'block';
    
    const labels = top10Products.map(p => truncateText(p.description, 30));
    const data = top10Products.map(p => p.totalQuantity);
    
    if (productsChartInstance) {
        productsChartInstance.destroy();
    }
    
    productsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Etiquetas Solicitadas',
                data: data,
                backgroundColor: 'rgba(231, 76, 60, 0.8)',
                borderColor: '#E74C3C',
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        title: function(context) {
                            const index = context[0].dataIndex;
                            return top10Products[index].description;
                        },
                        label: function(context) {
                            return `${context.parsed.x} etiquetas`;
                        },
                        afterLabel: function(context) {
                            const index = context.dataIndex;
                            return `UPC: ${top10Products[index].upc}`;
                        }
                    },
                    backgroundColor: 'rgba(45, 45, 68, 0.95)',
                    titleColor: '#E0E0E0',
                    bodyColor: '#E0E0E0',
                    borderColor: '#E74C3C',
                    borderWidth: 1,
                    padding: 12
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        color: '#E0E0E0',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    ticks: {
                        color: '#E0E0E0',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            }
        }
    });
}

// ========================
// GRÁFICA DE USUARIOS MÁS ACTIVOS
// ========================
function updateUsersChart(requests) {
    const ctx = document.getElementById('usersChart').getContext('2d');
    const noDataDiv = document.getElementById('usersNoData');
    const canvas = document.getElementById('usersChart');
    
    // Agrupar por usuario y sumar cantidades
    const usersMap = {};
    
    requests.forEach(request => {
        const userName = request.NombreCompleto;
        const quantity = request.CantidadSolicitada;
        
        if (!usersMap[userName]) {
            usersMap[userName] = 0;
        }
        
        usersMap[userName] += quantity;
    });
    
    // Convertir a array y ordenar por cantidad
    const usersArray = Object.keys(usersMap).map(userName => ({
        userName: userName,
        totalQuantity: usersMap[userName]
    }));
    
    usersArray.sort((a, b) => b.totalQuantity - a.totalQuantity);
    
    // Tomar los top 10
    const top10Users = usersArray.slice(0, 10);
    
    if (top10Users.length === 0) {
        noDataDiv.style.display = 'flex';
        canvas.style.display = 'none';
        if (usersChartInstance) {
            usersChartInstance.destroy();
            usersChartInstance = null;
        }
        return;
    }
    
    noDataDiv.style.display = 'none';
    canvas.style.display = 'block';
    
    const labels = top10Users.map(u => u.userName);
    const data = top10Users.map(u => u.totalQuantity);
    
    if (usersChartInstance) {
        usersChartInstance.destroy();
    }
    
    usersChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Etiquetas Solicitadas',
                data: data,
                backgroundColor: 'rgba(52, 152, 219, 0.8)',
                borderColor: '#3498DB',
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.parsed.x} etiquetas`;
                        }
                    },
                    backgroundColor: 'rgba(45, 45, 68, 0.95)',
                    titleColor: '#E0E0E0',
                    bodyColor: '#E0E0E0',
                    borderColor: '#3498DB',
                    borderWidth: 1,
                    padding: 12
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        color: '#E0E0E0',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    ticks: {
                        color: '#E0E0E0',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            }
        }
    });
}

// ========================
// UTILIDADES
// ========================
function truncateText(text, maxLength) {
    if (text.length <= maxLength) {
        return text;
    }
    return text.substring(0, maxLength - 3) + '...';
}

// ========================
// VER TODAS LAS SOLICITUDES
// ========================
async function loadAllRequests() {
    try {
        const connection = await connectionString();
        
        const allRequestsData = await connection.query(`
            SELECT
                etiquetas_impresas.Upc,
                usuarios.NombreCompleto,
                etiquetas_impresas.CantidadImpresa as CantidadSolicitada,
                etiquetas_impresas.PrecioAlMomento AS Precio,
                etiquetas_impresas.FechaHoraImpresion AS FechaSolicitud,
                etiquetas_impresas.Estado
            FROM
                etiquetas_impresas
            INNER JOIN
                usuarios ON etiquetas_impresas.UsuarioId = usuarios.Id
            ORDER BY
                etiquetas_impresas.FechaHoraImpresion DESC
            LIMIT 1000
        `);
        
        await connection.close();
        
        displayRequests(allRequestsData, 'allRequestsTableBody');
        
    } catch (error) {
        console.error('Error cargando solicitudes:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se pudieron cargar las solicitudes',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}

// ========================
// MOSTRAR SOLICITUDES EN TABLA
// ========================
function displayRequests(requests, tableBodyId = 'allRequestsTableBody') {
    const tbody = document.getElementById(tableBodyId);
    
    if (requests.length === 0) {
        tbody.innerHTML = `
            <tr class="no-data">
                <td colspan="7">
                    <i class="fas fa-inbox"></i>
                    <p>No hay solicitudes para mostrar</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = requests.map(request => {
        const statusClass = request.Estado === 0 ? 'status-pending' : 'status-completed';
        const statusText = request.Estado === 0 ? 'Pendiente' : 'Completada';
        const fecha = new Date(request.FechaSolicitud).toLocaleString('es-ES');
        
        return `
            <tr>
                <td>${request.Upc}</td>
                <td>${request.NombreCompleto}</td>
                <td>${request.CantidadSolicitada}</td>
                <td>Q ${parseFloat(request.Precio).toFixed(2)}</td>
                <td>${fecha}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="action-btn btn-view" onclick="viewRequest('${request.Upc}')">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${request.Estado === 0 ? `
                    <button class="action-btn" onclick="completeRequest('${request.Upc}')">
                        <i class="fas fa-check"></i>
                    </button>
                    ` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

// ========================
// BUSCAR POR FECHA
// ========================
async function searchByDate() {
    const filterDate = document.getElementById('filterDate').value;
    
    if (!filterDate) {
        Swal.fire({
            icon: 'warning',
            title: 'Fecha requerida',
            text: 'Por favor selecciona una fecha',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    try {
        const connection = await connectionString();
        
        const dateRequests = await connection.query(`
            SELECT
                etiquetas_impresas.Upc,
                usuarios.NombreCompleto,
                etiquetas_impresas.CantidadImpresa as CantidadSolicitada,
                etiquetas_impresas.PrecioAlMomento AS Precio,
                etiquetas_impresas.FechaHoraImpresion AS FechaSolicitud,
                etiquetas_impresas.Estado
            FROM
                etiquetas_impresas
            INNER JOIN
                usuarios ON etiquetas_impresas.UsuarioId = usuarios.Id
            WHERE
                DATE(etiquetas_impresas.FechaHoraImpresion) = ?
            ORDER BY
                etiquetas_impresas.FechaHoraImpresion DESC
        `, [filterDate]);
        
        await connection.close();
        
        displayRequests(dateRequests, 'allRequestsTableBody');
        
    } catch (error) {
        console.error('Error buscando por fecha:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se pudo realizar la búsqueda',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}

// ========================
// GENERAR REPORTE
// ========================
async function generateReport() {
    const startDate = document.getElementById('reportStartDate').value;
    const endDate = document.getElementById('reportEndDate').value;
    
    if (!startDate || !endDate) {
        Swal.fire({
            icon: 'warning',
            title: 'Fechas requeridas',
            text: 'Por favor selecciona un rango de fechas',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    try {
        const connection = await connectionString();
        
        const reportData = await connection.query(`
            SELECT
                etiquetas_impresas.Upc,
                usuarios.NombreCompleto,
                etiquetas_impresas.CantidadImpresa as CantidadSolicitada,
                etiquetas_impresas.PrecioAlMomento AS Precio,
                etiquetas_impresas.FechaHoraImpresion AS FechaSolicitud,
                etiquetas_impresas.Estado
            FROM
                etiquetas_impresas
            INNER JOIN
                usuarios ON etiquetas_impresas.UsuarioId = usuarios.Id
            WHERE
                DATE(etiquetas_impresas.FechaHoraImpresion) BETWEEN ? AND ?
            ORDER BY
                etiquetas_impresas.FechaHoraImpresion DESC
        `, [startDate, endDate]);
        
        await connection.close();
        
        // Actualizar resumen
        const totalLabels = reportData.reduce((sum, r) => sum + r.CantidadSolicitada, 0);
        const totalValue = reportData.reduce((sum, r) => sum + (r.CantidadSolicitada * r.Precio), 0);
        
        document.getElementById('reportPeriod').textContent = `${startDate} - ${endDate}`;
        document.getElementById('reportTotalLabels').textContent = totalLabels;
        document.getElementById('reportTotalValue').textContent = `Q ${totalValue.toFixed(2)}`;
        
        // Mostrar tabla
        displayReportTable(reportData);
        
        Swal.fire({
            icon: 'success',
            title: 'Reporte generado',
            text: `Se encontraron ${reportData.length} registros`,
            timer: 2000,
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        
    } catch (error) {
        console.error('Error generando reporte:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se pudo generar el porte',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}

// ========================
// MOSTRAR TABLA DE REPORTE
// ========================
function displayReportTable(data) {
    const tbody = document.getElementById('reportTableBody');
    
    if (data.length === 0) {
        tbody.innerHTML = `
            <tr class="no-data">
                <td colspan="7">
                    <i class="fas fa-inbox"></i>
                    <p>No se encontraron registros en el período seleccionado</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = data.map(item => {
        const statusClass = item.Estado === 0 ? 'status-pending' : 'status-completed';
        const statusText = item.Estado === 0 ? 'Pendiente' : 'Completada';
        const fecha = new Date(item.FechaSolicitud).toLocaleString('es-ES');
        const subtotal = item.CantidadSolicitada * item.Precio;
        
        return `
            <tr>
                <td>${item.Upc}</td>
                <td>${item.NombreCompleto}</td>
                <td>${item.CantidadSolicitada}</td>
                <td>Q ${parseFloat(item.Precio).toFixed(2)}</td>
                <td>Q ${subtotal.toFixed(2)}</td>
                <td>${fecha}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            </tr>
        `;
    }).join('');
}

// ========================
// EXPORTAR REPORTE
// ========================
function exportReport() {
    const tbody = document.getElementById('reportTableBody');
    
    if (tbody.querySelector('.no-data')) {
        Swal.fire({
            icon: 'warning',
            title: 'No hay datos',
            text: 'Primero genera un reporte para exportar',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    Swal.fire({
        icon: 'info',
        title: 'Exportando...',
        text: 'Funcionalidad de exportación en desarrollo',
        confirmButtonColor: '#E74C3C',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
}

// ========================
// ACCIONES DE SOLICITUDES
// ========================
function viewRequest(upc) {
    Swal.fire({
        icon: 'info',
        title: 'Detalle de Solicitud',
        html: `<p>UPC: ${upc}</p><p>Funcionalidad en desarrollo</p>`,
        confirmButtonColor: '#E74C3C',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
}

async function completeRequest(upc) {
    const result = await Swal.fire({
        icon: 'question',
        title: '¿Completar solicitud?',
        text: `¿Deseas marcar esta solicitud como completada?`,
        showCancelButton: true,
        confirmButtonText: 'Sí, completar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#27AE60',
        cancelButtonColor: '#E74C3C',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
    
    if (result.isConfirmed) {
        try {
            const connection = await connectionString();
            
            await connection.query(`
                UPDATE etiquetas_impresas 
                SET Estado = 1 
                WHERE Upc = ?
            `, [upc]);
            
            await connection.close();
            
            Swal.fire({
                icon: 'success',
                title: '¡Completada!',
                text: 'La solicitud ha sido marcada como completada',
                timer: 2000,
                confirmButtonColor: '#E74C3C',
                background: '#2D2D44',
                color: '#E0E0E0'
            });
            
            // Recargar datos
            loadDashboardData();
            
        } catch (error) {
            console.error('Error completando solicitud:', error);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'No se pudo completar la solicitud',
                confirmButtonColor: '#E74C3C',
                background: '#2D2D44',
                color: '#E0E0E0'
            });
        }
    }
}

// ========================
// CERRAR SESIÓN
// ========================
async function logout() {
    const result = await Swal.fire({
        icon: 'question',
        title: '¿Cerrar sesión?',
        text: '¿Estás seguro que deseas salir del sistema?',
        showCancelButton: true,
        confirmButtonText: 'Sí, salir',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#E74C3C',
        cancelButtonColor: '#A0A0A0',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
    
    if (result.isConfirmed) {
        localStorage.removeItem('userData');
        window.location.href = '../Vistas/Login.html';
    }
}