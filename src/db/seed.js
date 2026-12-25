import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';

const SAMPLE_CATEGORIES = [
  {
    name: 'Electrónica',
    description: 'Equipos informáticos, periféricos y componentes electrónicos.'
  },
  {
    name: 'Mobiliario',
    description: 'Sillas ergonómicas, escritorios y equipamiento de oficina.'
  },
  {
    name: 'Papelería',
    description: 'Material consumible de oficina, cuadernos y archivadores.'
  },
  {
    name: 'Redes y Conectividad',
    description: 'Switches, cables estructurados y dispositivos de red.'
  }
];

const SAMPLE_SUPPLIERS = [
  {
    name: 'TecnoSur Distribuciones S.L.',
    email: 'ventas@tecnosur.example.com',
    phone: '+34 910 234 567',
    address: 'Calle de la Innovación 14, Madrid'
  },
  {
    name: 'OfiConfort Ibérica',
    email: 'pedidos@oficonfort.example.com',
    phone: '+34 932 876 543',
    address: 'Av. Diagonal 210, Barcelona'
  },
  {
    name: 'Papelera del Norte S.A.',
    email: 'contacto@papeleranorte.example.com',
    phone: '+34 944 112 233',
    address: 'Pol. Ind. Asua 8, Bilbao'
  },
  {
    name: 'NetLink Comunicaciones',
    email: 'soporte@netlink.example.com',
    phone: '+34 963 445 566',
    address: 'Calle Colón 45, Valencia'
  }
];

const SAMPLE_PRODUCTS = [
  {
    sku: 'ELEC-MON-27',
    name: 'Monitor LED 27" QHD',
    description: 'Monitor IPS de 27 pulgadas con resolución 2560x1440 y ajuste en altura.',
    price: 289.95,
    stock: 14,
    categoryName: 'Electrónica',
    supplierEmail: 'ventas@tecnosur.example.com'
  },
  {
    sku: 'ELEC-TEC-MEC',
    name: 'Teclado Mecánico Compacto',
    description: 'Teclado USB-C con switches táctiles silenciosos y distribución española.',
    price: 74.5,
    stock: 3,
    categoryName: 'Electrónica',
    supplierEmail: 'ventas@tecnosur.example.com'
  },
  {
    sku: 'ELEC-RAT-ERG',
    name: 'Ratón Inalámbrico Ergonómico',
    description: 'Ratón recargable de precisión con conectividad Bluetooth y receptor USB.',
    price: 39.9,
    stock: 25,
    categoryName: 'Electrónica',
    supplierEmail: 'ventas@tecnosur.example.com'
  },
  {
    sku: 'MOB-SIL-PRO',
    name: 'Silla Ergonómica de Malla',
    description: 'Silla de oficina con soporte lumbar regulable y reposabrazos 3D.',
    price: 215.0,
    stock: 6,
    categoryName: 'Mobiliario',
    supplierEmail: 'pedidos@oficonfort.example.com'
  },
  {
    sku: 'MOB-MES-140',
    name: 'Escritorio Regulable 140x70 cm',
    description: 'Mesa de trabajo de madera reciclada con estructura metálica blanca.',
    price: 320.0,
    stock: 0,
    categoryName: 'Mobiliario',
    supplierEmail: 'pedidos@oficonfort.example.com'
  },
  {
    sku: 'PAP-FOL-A4',
    name: 'Caja de 5 Paquetes Papel A4 Reciclado',
    description: 'Papel ecológico 80 g/m² certificado FSC (2500 hojas por caja).',
    price: 24.75,
    stock: 42,
    categoryName: 'Papelería',
    supplierEmail: 'contacto@papeleranorte.example.com'
  },
  {
    sku: 'RED-SWT-8P',
    name: 'Switch Gigabit 8 Puertos',
    description: 'Conmutador Ethernet metálico sin gestión con bajo consumo energético.',
    price: 32.4,
    stock: 5,
    categoryName: 'Redes y Conectividad',
    supplierEmail: 'soporte@netlink.example.com'
  },
  {
    sku: 'RED-CAB-CAT6',
    name: 'Cable Ethernet Cat6 5m',
    description: 'Latiguillo de red apantallado U/FTP de 5 metros.',
    price: 6.95,
    stock: 60,
    categoryName: 'Redes y Conectividad',
    supplierEmail: 'soporte@netlink.example.com'
  }
];

/**
 * Inserta datos de prueba de forma idempotente (sin duplicar registros existentes).
 * @param {import('node:sqlite').DatabaseSync} db
 * @returns {{ categoriesInserted: number, suppliersInserted: number, productsInserted: number }}
 */
export function seedDatabase(db) {
  const insertCategory = db.prepare(
    'INSERT OR IGNORE INTO categories (name, description) VALUES (?, ?)'
  );
  const insertSupplier = db.prepare(
    'INSERT OR IGNORE INTO suppliers (name, email, phone, address) VALUES (?, ?, ?, ?)'
  );
  const findCategoryId = db.prepare(
    'SELECT id FROM categories WHERE name = ? COLLATE NOCASE'
  );
  const findSupplierId = db.prepare(
    'SELECT id FROM suppliers WHERE email = ? COLLATE NOCASE'
  );
  const insertProduct = db.prepare(
    `INSERT OR IGNORE INTO products
      (sku, name, description, price, stock, category_id, supplier_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  let categoriesInserted = 0;
  let suppliersInserted = 0;
  let productsInserted = 0;

  db.exec('BEGIN');
  try {
    for (const category of SAMPLE_CATEGORIES) {
      const result = insertCategory.run(category.name, category.description);
      categoriesInserted += Number(result.changes);
    }

    for (const supplier of SAMPLE_SUPPLIERS) {
      const result = insertSupplier.run(
        supplier.name,
        supplier.email,
        supplier.phone,
        supplier.address
      );
      suppliersInserted += Number(result.changes);
    }

    for (const product of SAMPLE_PRODUCTS) {
      const category = findCategoryId.get(product.categoryName);
      const supplier = findSupplierId.get(product.supplierEmail);
      if (!category || !supplier) {
        throw new Error(
          `No se pudo resolver la categoría o el proveedor para el SKU ${product.sku}`
        );
      }

      const result = insertProduct.run(
        product.sku,
        product.name,
        product.description,
        product.price,
        product.stock,
        category.id,
        supplier.id
      );
      productsInserted += Number(result.changes);
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return { categoriesInserted, suppliersInserted, productsInserted };
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const db = openDatabase();
  try {
    const summary = seedDatabase(db);
    console.log(
      `Seed completado: ${summary.categoriesInserted} categorías, ${summary.suppliersInserted} proveedores y ${summary.productsInserted} productos insertados.`
    );
  } finally {
    db.close();
  }
}
