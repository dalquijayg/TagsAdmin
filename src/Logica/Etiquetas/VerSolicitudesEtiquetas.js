const { connectionString } = require('../Conexion/Conexion');
const Swal = require('sweetalert2');

// Variables globales
let allRequests = [];
let filteredRequests = [];
let groupedRequests = [];
let selectedUsers = [];

document.addEventListener('DOMContentLoaded', () => {
    loadPendingRequests();
    initializeEvents();
    setDefaultDates();
    loadPrinters();
});

async function loadPrinters() {
    try {
        const { ipcRenderer } = require('electron');
        const printers = await ipcRenderer.invoke('get-printers');
        
        console.log('Impresoras disponibles:', printers);
        
        const select = document.getElementById('printerSelect');
        select.innerHTML = '<option value="">Predeterminada del sistema</option>';
        
        printers.forEach(printer => {
            const option = document.createElement('option');
            option.value = printer.name;
            option.textContent = printer.name;
            if (printer.isDefault) {
                option.selected = true;
                option.textContent += ' (Predeterminada)';
            }
            select.appendChild(option);
        });
        
        window.availablePrinters = printers;
        
    } catch (error) {
        console.error('Error cargando impresoras:', error);
    }
}

function initializeEvents() {
    document.getElementById('searchBtn').addEventListener('click', applyFilters);
    document.getElementById('refreshBtn').addEventListener('click', loadPendingRequests);
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
    document.getElementById('printAllBtn').addEventListener('click', printAllSelected);
    document.getElementById('selectAllCheckbox').addEventListener('change', toggleSelectAll);
    
    const filterInputs = document.querySelectorAll('.filter-input');
    filterInputs.forEach(input => {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                applyFilters();
            }
        });
    });
    
    const closeModalBtn = document.getElementById('closePreviewModal');
    const modalOverlay = document.getElementById('modalOverlay');
    const cancelBtn = document.getElementById('cancelPrintBtn');
    
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
    if (modalOverlay) modalOverlay.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    
    const refreshPrintersBtn = document.getElementById('refreshPrintersBtn');
    if (refreshPrintersBtn) {
        refreshPrintersBtn.addEventListener('click', loadPrinters);
    }
}

function setDefaultDates() {
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);
    
    const formatDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    document.getElementById('filterDateFrom').value = formatDate(thirtyDaysAgo);
    document.getElementById('filterDateTo').value = formatDate(today);
}

async function loadPendingRequests() {
    try {
        showLoading();
        
        const connection = await connectionString();
        
        const requests = await connection.query(`
            SELECT
                etiquetas_impresas.Upc, 
                productos.DescLarga,
                usuarios.Id AS UsuarioId,
                usuarios.NombreCompleto, 
                etiquetas_impresas.CantidadImpresa AS CantidadSolicitada, 
                etiquetas_impresas.PrecioAlMomento AS Precio, 
                etiquetas_impresas.FechaHoraImpresion AS FechaSolicitud
            FROM
                etiquetas_impresas
                INNER JOIN
                usuarios
                ON 
                    etiquetas_impresas.UsuarioId = usuarios.Id
                INNER JOIN
                productos
                ON 
                    etiquetas_impresas.Upc = productos.Upc
            WHERE
                etiquetas_impresas.Estado = 0
            ORDER BY
                usuarios.NombreCompleto ASC,
                etiquetas_impresas.FechaHoraImpresion DESC
        `);
        
        await connection.close();
        
        allRequests = requests;
        filteredRequests = requests;
        
        // Agrupar por usuario
        groupRequestsByUser();
        
        // Actualizar estadísticas
        updateStatistics();
        
        // Mostrar en tabla agrupada
        displayGroupedRequests();
        
        Swal.close();
        
    } catch (error) {
        console.error('Error cargando solicitudes:', error);
        Swal.close();
        
        Swal.fire({
            icon: 'error',
            title: 'Error de Conexión',
            text: 'No se pudieron cargar las solicitudes pendientes',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}

function groupRequestsByUser() {
    const grouped = {};
    
    filteredRequests.forEach(request => {
        const userId = request.UsuarioId;
        
        if (!grouped[userId]) {
            grouped[userId] = {
                usuarioId: userId,
                nombreUsuario: request.NombreCompleto,
                productos: [],
                totalEtiquetas: 0,
                fechaUltimaSolicitud: request.FechaSolicitud
            };
        }
        
        grouped[userId].productos.push(request);
        grouped[userId].totalEtiquetas += request.CantidadSolicitada;
        
        // Actualizar fecha si es más reciente
        if (new Date(request.FechaSolicitud) > new Date(grouped[userId].fechaUltimaSolicitud)) {
            grouped[userId].fechaUltimaSolicitud = request.FechaSolicitud;
        }
    });
    
    // Convertir objeto a array
    groupedRequests = Object.values(grouped);
    
    console.log('Solicitudes agrupadas por usuario:', groupedRequests);
}

function showLoading() {
    Swal.fire({
        title: 'Cargando...',
        html: `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 15px;">
                <div class="spinner" style="border: 5px solid #f3f3f3; border-top: 5px solid #E74C3C; border-radius: 50%; width: 50px; height: 50px; animation: spin 1s linear infinite;"></div>
                <p style="color: #A0A0A0;">Obteniendo solicitudes pendientes...</p>
            </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        background: '#2D2D44',
        color: '#E0E0E0'
    });
}

function updateStatistics() {
    const totalPending = groupedRequests.length; // Cantidad de usuarios
    const totalLabels = groupedRequests.reduce((sum, group) => sum + group.totalEtiquetas, 0);
    
    document.getElementById('totalPending').textContent = totalPending;
    document.getElementById('totalLabels').textContent = totalLabels;
}

function displayGroupedRequests() {
    const tbody = document.getElementById('requestsTableBody');
    const resultsCount = document.getElementById('resultsCount');
    
    resultsCount.textContent = `${groupedRequests.length} usuario${groupedRequests.length !== 1 ? 's' : ''} con solicitudes`;
    
    if (groupedRequests.length === 0) {
        tbody.innerHTML = `
            <tr class="no-data">
                <td colspan="6">
                    <div class="no-data-content">
                        <i class="fas fa-inbox"></i>
                        <h3>No se encontraron solicitudes</h3>
                        <p>Intenta ajustar los filtros de búsqueda</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = groupedRequests.map((group, index) => {
        const fecha = new Date(group.fechaUltimaSolicitud).toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        return `
            <tr data-user-id="${group.usuarioId}" class="user-row">
                <td class="col-checkbox">
                    <input 
                        type="checkbox" 
                        class="user-checkbox" 
                        data-user-id="${group.usuarioId}"
                        onchange="handleUserCheckboxChange(this)"
                    >
                </td>
                <td class="col-user">
                    <div class="user-info">
                        <i class="fas fa-user-circle"></i>
                        <strong>${group.nombreUsuario}</strong>
                    </div>
                </td>
                <td class="col-products">
                    <span class="badge-products">${group.productos.length} producto${group.productos.length !== 1 ? 's' : ''}</span>
                </td>
                <td class="col-total-labels">
                    <span class="total-labels">${group.totalEtiquetas} etiqueta${group.totalEtiquetas !== 1 ? 's' : ''}</span>
                </td>
                <td class="col-date">${fecha}</td>
                <td class="col-actions">
                    <button 
                        class="btn-view-detail" 
                        onclick="viewUserDetail(${group.usuarioId})"
                        title="Ver detalle"
                    >
                        <i class="fas fa-eye"></i> Ver Detalle
                    </button>
                    <button 
                        class="btn-print" 
                        onclick="printUserLabels(${group.usuarioId})"
                        title="Imprimir todas las etiquetas"
                    >
                        <i class="fas fa-print"></i> Imprimir
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function applyFilters() {
    const filterUpc = document.getElementById('filterUpc').value.trim().toLowerCase();
    const filterDescription = document.getElementById('filterDescription').value.trim().toLowerCase();
    const filterDateFrom = document.getElementById('filterDateFrom').value;
    const filterDateTo = document.getElementById('filterDateTo').value;
    
    filteredRequests = allRequests.filter(request => {
        if (filterUpc && !request.Upc.toLowerCase().includes(filterUpc)) {
            return false;
        }
        
        if (filterDescription && !request.DescLarga.toLowerCase().includes(filterDescription)) {
            return false;
        }
        
        if (filterDateFrom || filterDateTo) {
            const requestDate = new Date(request.FechaSolicitud);
            requestDate.setHours(0, 0, 0, 0);
            
            if (filterDateFrom) {
                const dateFrom = new Date(filterDateFrom);
                dateFrom.setHours(0, 0, 0, 0);
                if (requestDate < dateFrom) {
                    return false;
                }
            }
            
            if (filterDateTo) {
                const dateTo = new Date(filterDateTo);
                dateTo.setHours(23, 59, 59, 999);
                if (requestDate > dateTo) {
                    return false;
                }
            }
        }
        
        return true;
    });
    
    groupRequestsByUser();
    updateStatistics();
    displayGroupedRequests();
    
    selectedUsers = [];
    document.getElementById('selectAllCheckbox').checked = false;
    
    Swal.fire({
        icon: 'success',
        title: 'Filtros Aplicados',
        text: `Se encontraron ${groupedRequests.length} usuario${groupedRequests.length !== 1 ? 's' : ''} con solicitudes`,
        timer: 2000,
        showConfirmButton: false,
        background: '#2D2D44',
        color: '#E0E0E0'
    });
}

function clearFilters() {
    document.getElementById('filterUpc').value = '';
    document.getElementById('filterDescription').value = '';
    setDefaultDates();
    
    filteredRequests = allRequests;
    groupRequestsByUser();
    updateStatistics();
    displayGroupedRequests();
    
    selectedUsers = [];
    document.getElementById('selectAllCheckbox').checked = false;
    
    Swal.fire({
        icon: 'info',
        title: 'Filtros Limpiados',
        text: 'Se han restablecido los filtros',
        timer: 1500,
        showConfirmButton: false,
        background: '#2D2D44',
        color: '#E0E0E0'
    });
}

function toggleSelectAll() {
    const selectAllCheckbox = document.getElementById('selectAllCheckbox');
    const checkboxes = document.querySelectorAll('.user-checkbox');
    
    checkboxes.forEach(checkbox => {
        checkbox.checked = selectAllCheckbox.checked;
    });
    
    if (selectAllCheckbox.checked) {
        selectedUsers = groupedRequests.map(group => group.usuarioId);
    } else {
        selectedUsers = [];
    }
}

function handleUserCheckboxChange(checkbox) {
    const userId = parseInt(checkbox.getAttribute('data-user-id'));
    
    if (checkbox.checked) {
        if (!selectedUsers.includes(userId)) {
            selectedUsers.push(userId);
        }
    } else {
        selectedUsers = selectedUsers.filter(id => id !== userId);
        document.getElementById('selectAllCheckbox').checked = false;
    }
}

async function viewUserDetail(userId) {
    const userGroup = groupedRequests.find(group => group.usuarioId === userId);
    
    if (!userGroup) return;
    
    let detailHTML = `
        <div style="max-height: 400px; overflow-y: auto;">
            <div style="text-align: left; padding: 10px;">
                <h3 style="color: var(--primary-red); margin-bottom: 15px;">
                    <i class="fas fa-user"></i> ${userGroup.nombreUsuario}
                </h3>
                <p style="margin-bottom: 20px; color: #A0A0A0;">
                    Total: <strong style="color: #E0E0E0;">${userGroup.totalEtiquetas}</strong> etiqueta${userGroup.totalEtiquetas !== 1 ? 's' : ''}
                </p>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #16213E; border-bottom: 2px solid #E74C3C;">
                            <th style="padding: 10px; text-align: left;">UPC</th>
                            <th style="padding: 10px; text-align: left;">Producto</th>
                            <th style="padding: 10px; text-align: center;">Cantidad</th>
                            <th style="padding: 10px; text-align: right;">Precio</th>
                        </tr>
                    </thead>
                    <tbody>
    `;
    
    userGroup.productos.forEach((producto, index) => {
        const bgColor = index % 2 === 0 ? '#2D2D44' : '#1A1A2E';
        detailHTML += `
            <tr style="background: ${bgColor}; border-bottom: 1px solid #3A3A50;">
                <td style="padding: 10px; color: #3498DB; font-weight: 600;">${producto.Upc}</td>
                <td style="padding: 10px; color: #E0E0E0;">${producto.DescLarga}</td>
                <td style="padding: 10px; text-align: center; color: #F39C12; font-weight: 600;">${producto.CantidadSolicitada}</td>
                <td style="padding: 10px; text-align: right; color: #27AE60; font-weight: 600;">Q ${parseFloat(producto.Precio).toFixed(2)}</td>
            </tr>
        `;
    });
    
    detailHTML += `
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    await Swal.fire({
        title: 'Detalle de Solicitudes',
        html: detailHTML,
        width: '800px',
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-print"></i> Imprimir Todo',
        cancelButtonText: 'Cerrar',
        confirmButtonColor: '#E74C3C',
        cancelButtonColor: '#A0A0A0',
        background: '#2D2D44',
        color: '#E0E0E0'
    }).then((result) => {
        if (result.isConfirmed) {
            printUserLabels(userId);
        }
    });
}

async function printUserLabels(userId) {
    const userGroup = groupedRequests.find(group => group.usuarioId === userId);
    
    if (!userGroup) {
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se encontraron solicitudes para este usuario',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    const result = await Swal.fire({
        icon: 'question',
        title: 'Confirmar Impresión',
        html: `
            <div style="text-align: left; padding: 10px;">
                <p><strong>Usuario:</strong> ${userGroup.nombreUsuario}</p>
                <p><strong>Productos:</strong> ${userGroup.productos.length}</p>
                <p><strong>Total de Etiquetas:</strong> ${userGroup.totalEtiquetas}</p>
                <hr style="margin: 15px 0; border: 1px solid #3A3A50;">
                <p style="color: #F39C12;"><i class="fas fa-info-circle"></i> ¿Deseas imprimir todas las etiquetas de este usuario?</p>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-print"></i> Sí, Imprimir',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#E74C3C',
        cancelButtonColor: '#A0A0A0',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
    
    if (result.isConfirmed) {
        const upcs = userGroup.productos.map(p => p.Upc);
        await processPrint(upcs);
    }
}

async function printAllSelected() {
    if (selectedUsers.length === 0) {
        Swal.fire({
            icon: 'warning',
            title: 'Sin Selección',
            text: 'Por favor selecciona al menos un usuario para imprimir',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        return;
    }
    
    const totalLabels = selectedUsers.reduce((sum, userId) => {
        const group = groupedRequests.find(g => g.usuarioId === userId);
        return sum + (group ? group.totalEtiquetas : 0);
    }, 0);
    
    const result = await Swal.fire({
        icon: 'question',
        title: 'Confirmar Impresión Múltiple',
        html: `
            <div style="text-align: center; padding: 10px;">
                <p style="font-size: 1.1rem; margin-bottom: 15px;">
                    <strong>${selectedUsers.length}</strong> usuario${selectedUsers.length !== 1 ? 's' : ''} seleccionado${selectedUsers.length !== 1 ? 's' : ''}
                </p>
                <p style="font-size: 1.1rem; margin-bottom: 15px;">
                    <strong>${totalLabels}</strong> etiqueta${totalLabels !== 1 ? 's' : ''} en total
                </p>
                <hr style="margin: 15px 0; border: 1px solid #3A3A50;">
                <p style="color: #F39C12;"><i class="fas fa-info-circle"></i> ¿Deseas imprimir todas las etiquetas seleccionadas?</p>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-print"></i> Sí, Imprimir Todas',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#27AE60',
        cancelButtonColor: '#A0A0A0',
        background: '#2D2D44',
        color: '#E0E0E0'
    });
    
    if (result.isConfirmed) {
        const allUpcs = [];
        selectedUsers.forEach(userId => {
            const group = groupedRequests.find(g => g.usuarioId === userId);
            if (group) {
                group.productos.forEach(p => allUpcs.push(p.Upc));
            }
        });
        await processPrint(allUpcs);
    }
}

async function processPrint(upcs) {
    Swal.fire({
        title: 'Procesando...',
        html: `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 15px;">
                <div class="spinner" style="border: 5px solid #f3f3f3; border-top: 5px solid #E74C3C; border-radius: 50%; width: 50px; height: 50px; animation: spin 1s linear infinite;"></div>
                <p style="color: #A0A0A0;">Preparando etiquetas para imprimir...</p>
            </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        background: '#2D2D44',
        color: '#E0E0E0'
    });
    
    try {
        const connection = await connectionString();
        
        const requestsDetails = [];
        for (const upc of upcs) {
            const details = await connection.query(`
                SELECT
                    etiquetas_impresas.Upc, 
                    productos.DescLarga,
                    etiquetas_impresas.CantidadImpresa AS CantidadSolicitada, 
                    etiquetas_impresas.PrecioAlMomento AS Precio
                FROM
                    etiquetas_impresas
                    INNER JOIN
                    productos
                    ON 
                        etiquetas_impresas.Upc = productos.Upc
                WHERE
                    etiquetas_impresas.Upc = ? AND etiquetas_impresas.Estado = 0
                LIMIT 1
            `, [upc]);
            
            if (details.length > 0) {
                requestsDetails.push(details[0]);
            }
        }
        
        await connection.close();
        
        await generateAndPrintLabels(requestsDetails);
        
        const connectionUpdate = await connectionString();
        
        for (const upc of upcs) {
            await connectionUpdate.query(`
                UPDATE etiquetas_impresas 
                SET Estado = 1 
                WHERE Upc = ? AND Estado = 0
            `, [upc]);
        }
        
        await connectionUpdate.close();
        
        Swal.fire({
            icon: 'success',
            title: '¡Impresión Exitosa!',
            html: `
                <div style="text-align: center;">
                    <p style="font-size: 1.1rem; margin-bottom: 10px;">
                        Se han procesado las etiquetas correctamente
                    </p>
                    <p style="color: #A0A0A0;">Las solicitudes han sido marcadas como completadas</p>
                </div>
            `,
            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#27AE60',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
        
        await loadPendingRequests();
        
        selectedUsers = [];
        document.getElementById('selectAllCheckbox').checked = false;
        
    } catch (error) {
        console.error('Error en impresión:', error);
        
        Swal.fire({
            icon: 'error',
            title: 'Error en Impresión',
            text: 'Ocurrió un error al procesar las etiquetas',
            confirmButtonColor: '#E74C3C',
            background: '#2D2D44',
            color: '#E0E0E0'
        });
    }
}
async function generateAndPrintLabels(requestsDetails) {
    const path = require('path');
    const fs = require('fs');
    
    // Leer las fuentes y convertirlas a base64
    let baloo2Base64 = '';
    let houschkaBase64 = '';
    
    try {
        const baloo2Path = path.join(__dirname, '../Fuentes/Baloo2-Bold.ttf');
        const houschkaPath = path.join(__dirname, '../Fuentes/HouschkaRoundedAlt-Regular6.ttf');
        
        if (fs.existsSync(baloo2Path)) {
            const baloo2Buffer = fs.readFileSync(baloo2Path);
            baloo2Base64 = baloo2Buffer.toString('base64');
        }
        
        if (fs.existsExists(houschkaPath)) {
            const houschkaBuffer = fs.readFileSync(houschkaPath);
            houschkaBase64 = houschkaBuffer.toString('base64');
        }
    } catch (error) {
        console.error('Error cargando fuentes:', error);
    }
    
    // Crear ventana de impresión oculta
    const printWindow = document.createElement('iframe');
    printWindow.style.position = 'absolute';
    printWindow.style.width = '0';
    printWindow.style.height = '0';
    printWindow.style.border = 'none';
    document.body.appendChild(printWindow);
    
    // Generar HTML de etiquetas
    let labelsHTML = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                ${baloo2Base64 ? `
                @font-face {
                    font-family: 'Baloo2';
                    src: url(data:font/truetype;charset=utf-8;base64,${baloo2Base64}) format('truetype');
                    font-weight: bold;
                    font-style: normal;
                }
                ` : ''}
                
                ${houschkaBase64 ? `
                @font-face {
                    font-family: 'HouschkaRounded';
                    src: url(data:font/truetype;charset=utf-8;base64,${houschkaBase64}) format('truetype');
                    font-weight: normal;
                    font-style: normal;
                }
                ` : ''}
                
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                
                @page {
                    size: 3cm 10cm portrait;
                    margin: 0;
                }
                
                body {
                    margin: 0;
                    padding: 0;
                    width: 3cm;
                    height: 10cm;
                    background: transparent;
                }
                
                .label {
                    width: 3cm;
                    height: 10cm;
                    page-break-after: always;
                    position: relative;
                    overflow: hidden;
                    background: transparent;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                
                .label-content {
                    width: 10cm;
                    height: 3cm;
                    transform: rotate(90deg) translateX(-1.2cm);
                    transform-origin: center center;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    margin-left: -5cm;
                    margin-top: -1.5cm;
                    padding: 0.15cm 0.4cm;
                    gap: 0;
                }
                
                .label:last-child {
                    page-break-after: auto;
                }
                
                /* Precio - Centrado */
                .price {
                    font-family: ${baloo2Base64 ? "'Baloo2'," : ''} Arial, sans-serif;
                    font-size: 48pt;
                    font-weight: bold;
                    color: #000000;
                    line-height: 0.85;
                    margin: 0;
                    margin-bottom: -0.05cm;
                    padding: 0;
                    text-align: center;
                    width: 100%;
                    flex-shrink: 0;
                }
                
                /* Descripción UNA línea (corta) */
                .description-single {
                    font-family: ${baloo2Base64 ? "'Baloo2'," : ''} Arial, sans-serif;
                    font-size: 11pt;
                    font-weight: bold;
                    color: #000000;
                    line-height: 1.2;
                    text-align: center;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    width: 100%;
                    max-width: 8.5cm;
                    margin: 0;
                    margin-top: -0.05cm;
                    flex-shrink: 0;
                }
                
                /* Descripción DOS líneas (larga) */
                .description-double {
                    font-family: ${baloo2Base64 ? "'Baloo2'," : ''} Arial, sans-serif;
                    font-size: 10pt;
                    font-weight: bold;
                    color: #000000;
                    line-height: 1.2;
                    text-align: center;
                    word-wrap: break-word;
                    word-break: break-word;
                    overflow-wrap: break-word;
                    white-space: pre-line;
                    display: block;
                    width: 100%;
                    max-width: 8.5cm;
                    max-height: 0.75cm;
                    overflow: hidden;
                    margin: 0;
                    margin-top: -0.05cm;
                    flex-shrink: 0;
                }
                
                /* Código UPC - Centrado */
                .upc {
                    font-family: ${houschkaBase64 ? "'HouschkaRounded'," : ''} 'Courier New', monospace;
                    font-size: 9pt;
                    color: #000000;
                    letter-spacing: 0.3px;
                    white-space: nowrap;
                    text-align: center;
                    width: 100%;
                    flex-shrink: 0;
                    margin: 0;
                    margin-top: 0.03cm;
                }
                
                @media print {
                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                        background: transparent !important;
                    }
                    .label {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                        background: transparent !important;
                    }
                    @page {
                        background: transparent;
                    }
                }
            </style>
        </head>
        <body>
    `;
    
    // Generar cada etiqueta según la cantidad solicitada
    for (const request of requestsDetails) {
        const precio = formatPrice(request.Precio);
        const descripcionOriginal = request.DescLarga.toUpperCase();
        const upc = request.Upc;
        const cantidad = request.CantidadSolicitada;
        
        // Aplicar lógica de Xamarin para formatear descripción
        const { descripcionFormateada, usarDobleLinea } = formatearDescripcion(descripcionOriginal);
        
        // Determinar la clase CSS según el formato
        const descripcionClass = usarDobleLinea ? 'description-double' : 'description-single';
        
        // Generar múltiples etiquetas según la cantidad
        for (let i = 0; i < cantidad; i++) {
            labelsHTML += `
                <div class="label">
                    <div class="label-content">
                        <div class="price">${precio}</div>
                        <div class="${descripcionClass}">${descripcionFormateada}</div>
                        <div class="upc">${upc}</div>
                    </div>
                </div>
            `;
        }
    }
    
    labelsHTML += `
        </body>
        </html>
    `;
    
    // Cargar HTML en iframe
    const doc = printWindow.contentWindow.document;
    doc.open();
    doc.write(labelsHTML);
    doc.close();
    
    // Esperar a que cargue completamente y las fuentes se rendericen
    await new Promise(resolve => {
        const checkReady = () => {
            if (printWindow.contentWindow.document.readyState === 'complete') {
                setTimeout(resolve, 2000);
            } else {
                setTimeout(checkReady, 100);
            }
        };
        checkReady();
    });
    
    // Imprimir usando la API de Electron
    try {
        const { ipcRenderer } = require('electron');
        ipcRenderer.send('print-label', labelsHTML);
        
        setTimeout(() => {
            if (document.body.contains(printWindow)) {
                document.body.removeChild(printWindow);
            }
        }, 1000);
        
    } catch (error) {
        console.error('Error al imprimir con Electron:', error);
        
        try {
            printWindow.contentWindow.focus();
            printWindow.contentWindow.print();
        } catch (printError) {
            console.error('Error al imprimir:', printError);
            Swal.fire({
                icon: 'error',
                title: 'Error de Impresión',
                text: 'No se pudo enviar a la impresora: ' + printError.message,
                confirmButtonColor: '#E74C3C',
                background: '#2D2D44',
                color: '#E0E0E0'
            });
        }
        
        setTimeout(() => {
            if (document.body.contains(printWindow)) {
                document.body.removeChild(printWindow);
            }
        }, 3000);
    }
}
function formatearDescripcion(descripcionCompleta) {
    let descripcionFormateada = "";
    let usarDobleLinea = false;
    
    // Descripción corta - usar 1 línea
    if (descripcionCompleta.length <= 25) {
        descripcionFormateada = descripcionCompleta;
        usarDobleLinea = false;
    } 
    // Descripción larga - usar 2 líneas
    else {
        usarDobleLinea = true;
        
        // Manejo especial para néctares
        if (descripcionCompleta.includes("NECTAR")) {
            const partes = descripcionCompleta.split("NECTAR");
            if (partes.length > 1 && partes[1].trim().length > 0) {
                descripcionFormateada = `NECTAR DE LA BODEGONA\n${partes[1].trim()}`;
            } else {
                descripcionFormateada = "NECTAR DE\nLA BODEGONA";
            }
        } 
        // Para otros productos largos, dividir inteligentemente
        else {
            const palabras = descripcionCompleta.split(' ');
            let primeraLinea = "";
            let segundaLinea = "";
            
            // Buscar el mejor punto de división (aproximadamente la mitad)
            const caracteresTotal = descripcionCompleta.length;
            let caracteresAcumulados = 0;
            let indiceDivision = 0;
            
            for (let i = 0; i < palabras.length; i++) {
                caracteresAcumulados += palabras[i].length + 1; // +1 por el espacio
                if (caracteresAcumulados >= caracteresTotal / 2) {
                    indiceDivision = i;
                    break;
                }
            }
            
            // Evitar divisiones muy desbalanceadas
            if (indiceDivision < 1) indiceDivision = 1;
            if (indiceDivision >= palabras.length - 1) indiceDivision = palabras.length - 2;
            
            primeraLinea = palabras.slice(0, indiceDivision + 1).join(' ');
            segundaLinea = palabras.slice(indiceDivision + 1).join(' ');
            
            // Limitar longitud de cada línea
            if (primeraLinea.length > 30) primeraLinea = primeraLinea.substring(0, 27) + '...';
            if (segundaLinea.length > 30) segundaLinea = segundaLinea.substring(0, 27) + '...';
            
            descripcionFormateada = `${primeraLinea}\n${segundaLinea}`;
        }
    }
    
    return { descripcionFormateada, usarDobleLinea };
}
function formatPrice(price) {
    const priceNum = parseFloat(price);
    return priceNum.toFixed(2);
}
function truncateText(text, maxLength) {
    if (text.length <= maxLength) {
        return text;
    }
    return text.substring(0, maxLength - 3) + '...';
}
function closeModal() {
    const modal = document.getElementById('previewModal');
    const overlay = document.getElementById('modalOverlay');
    
    if (modal) modal.style.display = 'none';
    if (overlay) overlay.style.display = 'none';
}

// Animación del spinner (inyectar CSS si no existe)
if (!document.getElementById('spinner-style')) {
    const style = document.createElement('style');
    style.id = 'spinner-style';
    style.textContent = `
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
    `;
    document.head.appendChild(style);
}