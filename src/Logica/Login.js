const { connectionString } = require('../Conexion/Conexion'); // Asegúrate de que esta ruta sea correcta
const path = require('path'); // Para manejar rutas de archivo, útil para redirecciones
const Swal = require('sweetalert2'); // Importar SweetAlert2

// Toggle para mostrar/ocultar contraseña
document.getElementById('togglePassword').addEventListener('click', function() {
    const passwordInput = document.getElementById('password');
    const icon = this.querySelector('i');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
});

// Función para verificar credenciales (usando tu consulta SQL especificada)
async function verificarCredenciales(usuario, password) {
    try {
        const connection = await connectionString(); // Obtener la conexión a la base de datos
        const result = await connection.query(`
            SELECT
                usuarios.Id, 
                usuarios.IdNivel, 
                usuarios.Usuario, 
                usuarios.Password, 
                usuarios.NombreCompleto
            FROM
                usuarios
            WHERE
                usuarios.Activo = 1
                AND usuarios.IdNivel = 11
                AND usuarios.Usuario = ?
                AND usuarios.Password = ?
        `, [usuario, password]); // Pasar los valores de usuario y password como parámetros
        
        await connection.close(); // Cerrar la conexión
        
        if (result.length > 0) {
            return result[0]; // Devolver los datos del primer usuario encontrado
        } else {
            return null; // No se encontraron credenciales válidas
        }
    } catch (error) {
        console.error('Error de conexión o consulta:', error);
        throw error; // Propagar el error para manejarlo en el llamador
    }
}

// Función para mostrar SweetAlert de cargando
function mostrarCargando(mensaje = "Verificando...") {
    return Swal.fire({
        title: mensaje,
        html: `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 15px;">
                <div class="spinner" style="border: 5px solid #f3f3f3; border-top: 5px solid #E74C3C; border-radius: 50%; width: 50px; height: 50px; animation: spin 1s linear infinite;"></div>
            </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        background: '#2D2D44', // Fondo oscuro para el SweetAlert de carga
        color: '#E0E0E0' // Color de texto para el SweetAlert de carga
    });
}

// Animación del spinner CSS (inyectada en el head)
document.head.insertAdjacentHTML('beforeend', `
    <style>
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
    </style>
`);

// Evento submit del formulario de login
document.getElementById('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault(); // Prevenir el envío tradicional del formulario
    
    const usuario = document.getElementById('usuario').value.trim(); // Obtener usuario y limpiar espacios
    const password = document.getElementById('password').value; // Obtener contraseña
    
    // Validaciones básicas de campos vacíos
    if (!usuario || !password) {
        await Swal.fire({
            icon: 'warning',
            title: 'Campos incompletos',
            text: 'Por favor ingresa usuario y contraseña',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#E74C3C', // Color de botón rojo
            background: '#2D2D44', // Fondo oscuro para el SweetAlert
            color: '#E0E0E0' // Color de texto para el SweetAlert
        });
        return;
    }
    
    // Añadir clase para efectos visuales de envío (si los hay en CSS)
    document.querySelector('.login-box').classList.add('submitting');
    // Mostrar SweetAlert de cargando
    const loadingSwal = mostrarCargando('Verificando credenciales...');
    
    try {
        const userData = await verificarCredenciales(usuario, password); // Llamar a la función de verificación
        loadingSwal.close(); // Cerrar SweetAlert de cargando
        document.querySelector('.login-box').classList.remove('submitting'); // Quitar clase de envío
        
        if (userData) {
            // Guardar datos del usuario en localStorage si las credenciales son correctas
            localStorage.setItem('userData', JSON.stringify(userData));
            
            // Añadir clase para efecto visual de éxito (si los hay en CSS)
            document.querySelector('.login-box').classList.add('success');
            
            await Swal.fire({
                icon: 'success',
                title: '¡Bienvenido!',
                html: `
                    <div style="text-align: center;">
                        <h3 style="margin: 20px 0; color: #F8F8F8;">${userData.NombreCompleto}</h3>
                        <p style="color: #A0A0A0;">Acceso autorizado al sistema</p>
                    </div>
                `,
                timer: 2000, // Cerrar automáticamente después de 2 segundos
                timerProgressBar: true,
                showConfirmButton: false,
                background: '#2D2D44', // Fondo oscuro para el SweetAlert
                color: '#E0E0E0' // Color de texto para el SweetAlert
            });
            
            // Redirigir a la página de Home
            // __dirname es el directorio del archivo actual (Logica).
            // path.join construye una ruta multiplataforma segura.
            window.location.href = path.join(__dirname, '..', 'Vistas', 'Home.html');
            
        } else {
            // Si las credenciales son incorrectas
            document.querySelector('.login-box').classList.add('error'); // Añadir clase de error
            
            await Swal.fire({
                icon: 'error',
                title: 'Credenciales incorrectas',
                text: 'Usuario o contraseña inválidos. Por favor verifica tus datos.',
                confirmButtonText: 'Aceptar',
                confirmButtonColor: '#E74C3C', // Color de botón rojo
                background: '#2D2D44', // Fondo oscuro para el SweetAlert
                color: '#E0E0E0' // Color de texto para el SweetAlert
            });
            
            // Quitar clase de error después de un tiempo
            setTimeout(() => {
                document.querySelector('.login-box').classList.remove('error');
            }, 1000);
            
            // Limpiar el campo de contraseña y enfocarlo
            document.getElementById('password').value = '';
            document.getElementById('password').focus();
        }
    } catch (error) {
        // Manejo de errores de conexión o consulta
        loadingSwal.close();
        document.querySelector('.login-box').classList.remove('submitting');
        document.querySelector('.login-box').classList.add('error');
        
        await Swal.fire({
            icon: 'error',
            title: 'Error de Conexión',
            text: 'Hubo un problema al conectar con la base de datos. Verifica tu conexión.',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#E74C3C', // Color de botón rojo
            background: '#2D2D44', // Fondo oscuro para el SweetAlert
            color: '#E0E0E0' // Color de texto para el SweetAlert
        });
        
        setTimeout(() => {
            document.querySelector('.login-box').classList.remove('error');
        }, 1000);
    }
});

// Focus automático en el campo de usuario al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('usuario').focus();
});