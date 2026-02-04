# PT Knitto Customer Order System - Documentation

**Melanjutkan dari PT Knitto Backend REST API**

Dokumentasi lengkap untuk sistem order pembelian customer yang baru diimplementasikan dengan worker/timer untuk processing dan rekap data.

---

## Fitur yang Diimplementasikan

### 1. **Endpoint Order Pembelian (Customer Order)**

#### POST `/api/customer-orders`
Membuat order pembelian baru dari customer.

**Request Body:**
```json
{
  "id_customer": 1,
  "name": "John Doe",
  "email": "john@example.com",
  "address": "Jl. Sudirman No 123",
  "payment_type": "Transfer",
  "items": [
    {
      "id_product": 1,
      "name": "Product A",
      "price": 5000,
      "qty": 2
    }
  ]
}
```

**Response Success (201):**
```json
{
  "success": true,
  "message": "Order berhasil diproses",
  "result": {
    "order_number": "ORDER-1-040226-00001",
    "id_customer": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "address": "Jl. Sudirman No 123",
    "payment_type": "Transfer",
    "items": [...],
    "total": 10000,
    "status": "Order Diterima",
    "created_at": "2026-02-04T10:30:00.000Z",
    "file_location": "database/customerorder/ORDER-1-040226-00001.json"
  }
}
```

#### GET `/api/customer-orders`
Mengambil semua order dari sistem.

**Response (200):**
```json
{
  "success": true,
  "message": "Orders retrieved successfully",
  "data": [...],
  "total": 5
}
```

#### GET `/api/customer-orders/customer/:id_customer`
Mengambil order berdasarkan customer ID.

**Example:** `GET /api/customer-orders/customer/1`

#### GET `/api/customer-orders/:order_number`
Mengambil detail order spesifik.

**Example:** `GET /api/customer-orders/ORDER-1-040226-00001`

#### PUT `/api/customer-orders/:order_number/status`
Update status order.

**Request Body:**
```json
{
  "status": "Order Dikirim"
}
```

### 4. **File-Based Storage**
- Order disimpan dalam format JSON
- Lokasi: `/database/customerorder/`
- Nama file: `{ORDER_NUMBER}.json`
- Directory auto-created jika belum ada

**File Format:**
```json
{
  "no_order": "ORDER-1-040226-00001",
  "id_customer": 1,
  "name": "John Doe",
  "email": "john@example.com",
  "address": "Jl. Sudirman No 123",
  "payment_type": "Transfer",
  "items": [
    {
      "id_product": 1,
      "name": "Product A",
      "price": 5000,
      "qty": 2
    }
  ],
  "total": 10000,
  "status": "Order Diterima",
  "created_at": "2026-02-04T10:30:00.000Z"
}
```

**Implementation Location:** `utils/schedulerService.ts` - `startOrderProcessingWorker()`

### Worker 2: Rekap Worker

**File Structure:**
```
/database/rekap-order/
├── REKAP-ORDER-040226.json     (Feb 4, 2026)
├── REKAP-ORDER-050226.json     (Feb 5, 2026)
└── rekap-processed.json        (tracking processed files)
```

**REKAP-ORDER-040226.json Format:**
```json
[
  {
    "no_order": "ORDER-1-040226-00001",
    "id_customer": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "address": "Jl. Sudirman No 123",
    "payment_type": "Transfer",
    "items": [...],
    "total": 10000,
    "status": "Dikirim ke customer",
    "created_at": "2026-02-04T10:30:00.000Z",
    "updated_at": "2026-02-04T10:40:00.000Z"
  },
  {
    "no_order": "ORDER-1-040226-00002",
    ...
  }
]
```

##  Cara Menggunakan

### 1. Start Server
```bash
npm run dev
```

### 2. Create Order (POST)
```bash
curl -X POST http://localhost:3000/api/customer-orders \
  -H "Content-Type: application/json" \
  -d '{
    "id_customer": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "address": "Jl. Test No 123",
    "payment_type": "Transfer",
    "items": [
      {"id_product": 1, "name": "Product A", "price": 5000, "qty": 2}
    ]
  }'
```

## File Structure

```
database/
├── customerorder/                    (created by POST endpoint)
│   ├── ORDER-1-040226-00001.json
│   ├── ORDER-1-040226-00002.json
│   ├── ORDER-2-040226-00001.json
│   └── ...
├── deliveredorder/                   (created by order processing worker)
│   ├── ORDER-1-040226-00001.json
│   ├── ORDER-1-040226-00002.json
│   ├── ORDER-2-040226-00001.json
│   └── ...
└── rekap-order/                      (created by rekap worker)
    ├── REKAP-ORDER-040226.json
    ├── REKAP-ORDER-050226.json
    ├── rekap-processed.json          (track processed files)
    └── ...
```

