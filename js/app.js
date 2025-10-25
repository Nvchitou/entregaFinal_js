// Constantes para cálculos
const IVA = 0.21;
const DESCUENTO_EFECTIVO = 0.10;
const RECARGO_TARJETA_3 = 0.12;

// Elementos DOM
const listaProductos = document.getElementById('lista-productos');
const carritoContenedor = document.getElementById('carrito-contenedor');
const resumenDiv = document.getElementById('resumen');
const vaciarBtn = document.getElementById('vaciar-carrito');
const guardarBtn = document.getElementById('guardar-carrito');
const cargarBtn = document.getElementById('cargar-carrito');
const formCheckout = document.getElementById('form-checkout');

// Clase Carrito para encapsular lógica (escalabilidad)
class Carrito {
  constructor() {
    this.items = [];
  }

  agregarProducto(id, cantidad, catalogo) {
    const producto = catalogo.find(p => p.id === id);
    if (!producto || cantidad <= 0) return false;
    if (producto.stock !== undefined && cantidad > producto.stock) {
      Swal.fire('Error', `Stock insuficiente para ${producto.nombre}. Disponible: ${producto.stock}`, 'error');
      return false;
    }
    const existente = this.items.find(item => item.id === id);
    if (existente) existente.cantidad += cantidad;
    else this.items.push({ id: producto.id, nombre: producto.nombre, precio: producto.precio, cantidad });
    return true;
  }

  eliminarProducto(id) {
    this.items = this.items.filter(item => item.id !== id);
  }

  calcularSubtotal() {
    return this.items.reduce((total, item) => total + item.precio * item.cantidad, 0);
  }

  calcularTotal(metodo) {
    const neto = this.calcularSubtotal();
    const iva = neto * IVA;
    let ajuste = 0;
    if (metodo === 'efectivo') ajuste = -(neto + iva) * DESCUENTO_EFECTIVO;
    else if (metodo === 'tarjeta3') ajuste = (neto + iva) * RECARGO_TARJETA_3;
    const total = neto + iva + ajuste;
    return { neto: Math.round(neto), iva: Math.round(iva), ajuste: Math.round(ajuste), total: Math.round(total) };
  }

  vaciar() {
    this.items = [];
  }

  guardarEnLocalStorage() {
    localStorage.setItem('miCarrito', JSON.stringify(this.items));
    Swal.fire('Guardado', 'Carrito guardado exitosamente.', 'success');
  }

  cargarDesdeLocalStorage() {
    const raw = localStorage.getItem('miCarrito');
    if (raw) {
      try {
        this.items = JSON.parse(raw);
      } catch (e) {
        Swal.fire('Error', 'No se pudo cargar el carrito guardado.', 'error');
      }
    }
  }
}

const miCarrito = new Carrito();
let catalogo = [];

// Cargar productos
fetch('./data/products.json')
  .then(resp => resp.json())
  .then(data => {
    catalogo = data;
    renderCatalogo();
    miCarrito.cargarDesdeLocalStorage();
    renderCarrito();
  })
  .catch(() => {
    Swal.fire('Error', 'No se pudieron cargar los productos.', 'error');
    catalogo = [];
    renderCatalogo();
  });

// Renderizar catálogo
function renderCatalogo() {
  listaProductos.innerHTML = '';
  catalogo.forEach(producto => {
    const card = document.createElement('div');
    card.className = 'product';
    card.innerHTML = `
      <h3>${producto.nombre}</h3>
      <div class="price">$${producto.precio}</div>
      <div>Categoria: ${producto.categoria}</div>
      <div class="controls">
        <input type="number" min="1" value="1" aria-label="Cantidad para ${producto.nombre}" />
        <button data-id="${producto.id}" class="add">Agregar</button>
      </div>
    `;
    listaProductos.appendChild(card);
  });
  listaProductos.querySelectorAll('button.add').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = Number(e.currentTarget.dataset.id);
      const input = e.currentTarget.parentElement.querySelector('input[type=number]');
      const cantidad = Number(input.value) || 1;
      if (miCarrito.agregarProducto(id, cantidad, catalogo)) {
        renderCarrito();
        Swal.fire('Agregado', `${cantidad} x ${catalogo.find(p => p.id === id).nombre} agregado al carrito.`, 'success');
      }
    });
  });
}

// Renderizar carrito
function renderCarrito() {
  carritoContenedor.innerHTML = '';
  if (miCarrito.items.length === 0) {
    carritoContenedor.innerHTML = '<p>Carrito vacío</p>';
    resumenDiv.textContent = '';
    return;
  }
  miCarrito.items.forEach(item => {
    const row = document.createElement('div');
    row.className = 'cart-row';
    row.innerHTML = `
      <div>${item.cantidad} x ${item.nombre}</div>
      <div>$${item.precio * item.cantidad}</div>
      <div><button class="secondary remove" data-id="${item.id}">Eliminar</button></div>
    `;
    carritoContenedor.appendChild(row);
  });
  carritoContenedor.querySelectorAll('button.remove').forEach(b => {
    b.addEventListener('click', (e) => {
      const id = Number(e.currentTarget.dataset.id);
      miCarrito.eliminarProducto(id);
      renderCarrito();
      Swal.fire('Eliminado', 'Producto removido del carrito.', 'info');
    });
  });
  const subtotal = miCarrito.calcularSubtotal();
  resumenDiv.textContent = `Subtotal: $${Math.round(subtotal)}`;
}

// Eventos
vaciarBtn.addEventListener('click', () => {
  miCarrito.vaciar();
  renderCarrito();
  Swal.fire('Vaciado', 'Carrito vaciado.', 'warning');
});
guardarBtn.addEventListener('click', () => miCarrito.guardarEnLocalStorage());
cargarBtn.addEventListener('click', () => {
  miCarrito.cargarDesdeLocalStorage();
  renderCarrito();
  Swal.fire('Cargado', 'Carrito cargado desde almacenamiento.', 'success');
});

formCheckout.addEventListener('submit', (e) => {
  e.preventDefault();
  if (miCarrito.items.length === 0) {
    Swal.fire('Error', 'El carrito está vacío.', 'error');
    return;
  }
  const nombre = document.getElementById('input-nombre').value.trim();
  if (!nombre) {
    Swal.fire('Error', 'Ingresa tu nombre.', 'error');
    return;
  }
  const metodo = document.getElementById('select-pago').value;
  const { neto, iva, ajuste, total } = miCarrito.calcularTotal(metodo);
  Swal.fire('Compra Exitosa', `Gracias ${nombre}. Total: $${total} (Neto: $${neto}, IVA: $${iva})`, 'success');
  const historial = JSON.parse(localStorage.getItem('historialCompras') || '[]');
  historial.push({ nombre, fecha: new Date().toISOString(), total, items: miCarrito.items });
  localStorage.setItem('historialCompras', JSON.stringify(historial));
  miCarrito.vaciar();
  renderCarrito();
});