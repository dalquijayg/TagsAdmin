const { app, BrowserWindow, ipcMain} = require('electron');
const path = require('path');

if (process.env.NODE_ENV !== 'production') {
    require('electron-reload')(__dirname);
}

let mainWindow;
let SolicitarEtiquetaWindow = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        },
        icon: path.join(__dirname, 'EtiquetaVacia.ico'),
        autoHideMenuBar: true,
        width: 1200,
        height: 800
    });

    mainWindow.maximize();
    mainWindow.loadURL(`file://${__dirname}/Vistas/Login.html`);
}
function SolicitudEtiquetaWindow() {
    if (SolicitarEtiquetaWindow) {
        if (SolicitarEtiquetaWindow.isMinimized()) SolicitarEtiquetaWindow.restore();
        SolicitarEtiquetaWindow.focus();
        return;
    }
    
    SolicitarEtiquetaWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        },
        icon: path.join(__dirname, 'EtiquetaVacia.ico'), // Cambia al icono de tu app
        title: 'Crear Producto',
        autoHideMenuBar: true
    });

    SolicitarEtiquetaWindow.loadURL(`file://${__dirname}/Vistas/VerSolicitudesEtiquetas.html`);
    
    SolicitarEtiquetaWindow.on('closed', () => {
        SolicitarEtiquetaWindow = null;
    });
}
ipcMain.on('print-label', async (event, htmlContent) => {
    try {
        // Crear una ventana oculta para imprimir
        const printWin = new BrowserWindow({
            show: false,
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false
            }
        });

        // Cargar el contenido HTML
        await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);

        // Esperar a que cargue el contenido
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Opciones de impresión silenciosa (sin diálogo)
        const options = {
            silent: true,  // Imprimir sin mostrar el diálogo
            printBackground: true,
            color: false,
            margins: {
                marginType: 'none'
            },
            pageSize: {
                width: 30000,  // 3cm en micrones
                height: 100000  // 10cm en micrones
            }
        };

        // Imprimir directamente a la impresora predeterminada
        printWin.webContents.print(options, (success, failureReason) => {
            if (!success) {
                console.error('Error al imprimir:', failureReason);
            }
            
            // Cerrar la ventana después de imprimir
            printWin.close();
        });

    } catch (error) {
        console.error('Error en el proceso de impresión:', error);
    }
});
ipcMain.handle('get-printers', async () => {
    try {
        const win = BrowserWindow.getFocusedWindow();
        if (win) {
            const printers = await win.webContents.getPrintersAsync();
            return printers;
        }
        return [];
    } catch (error) {
        console.error('Error obteniendo impresoras:', error);
        return [];
    }
});
app.on('ready', createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
ipcMain.on('open_solicitar_etiqueta', () => {
    SolicitudEtiquetaWindow();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});