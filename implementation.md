# Dokumentasi Implementasi - NexusStock (Sistem Manajemen Inventaris Native Full CRUD)

Dokumen ini menjelaskan arsitektur teknis, struktur data, logika manipulasi CRUD, dan آلية debugging untuk aplikasi **NexusStock** yang dibangun 100% native menggunakan **HTML5**, **Vanilla CSS**, dan **Vanilla JavaScript** tanpa backend server.

---

## 1. Arsitektur & Filosofi Sistem

Sesuai permintaan Anda untuk tidak menggunakan server backend dan langsung beroperasi secara native di browser dengan kemudahan debug menggunakan `file.json`, aplikasi ini mengadopsi arsitektur **Hybrid Native Local-File Persistence**:

```
+--------------------------------------------------------------------------+
|                        NEXUSSTOCK NATIVE BROWSER APP                     |
|                                                                          |
|  +----------------+      +--------------------+      +----------------+  |
|  |   index.html   | ---> |     js/app.js      | <--- | css/style.css  |  |
|  |  (Struktur UI) |      |   (Logika ES6+)    |      | (Desain Glass) |  |
|  +----------------+      +--------------------+      +----------------+  |
|                                     |                                    |
|              +----------------------+----------------------+             |
|              |                      |                      |             |
|              v                      v                      v             |
|    [ LocalStorage ]         [ Live Debugger ]      [ file.json I/O ]     |
|   Persistensi state       Inspektor real-time     Export & Import disk   |
+--------------------------------------------------------------------------+
```

1. **State Management & LocalStorage**: Semua operasi CRUD secara instan memperbarui memori array `this.items` di dalam kelas `NexusInventoryApp` dan disinkronkan ke `localStorage` browser dengan key `nexus_inventory_native_db`.
2. **File.JSON I/O (Export & Import)**:
   - **Import file.json**: Menggunakan `FileReader` HTML5 untuk membaca file database JSON eksternal dan langsung menggantikan state aplikasi.
   - **Export file.json**: Mengonversi array barang menjadi string JSON berformat rapi (`JSON.stringify(data, null, 2)`) dan memicu unduhan file `file.json` langsung ke penyimpanan komputer.
3. **Live JSON Debugger**: Fitur unik di mana Anda bisa mengklik tombol **"Live JSON Debugger"** pada header untuk melihat representasi kode JSON secara live tanpa perlu membuka file database di teks editor eksternal.

---

## 2. Struktur File Proyek

```text
d:\timedoor-antigravity\
│
├── index.html          # Struktur kerangka antarmuka (Dasbor KPI, Tabel, Modal Form, Modal Debugger)
├── file.json           # File database JSON awal berisi data sampel inventaris
├── implementation.md   # Dokumentasi teknis implementasi aplikasi ini
│
├── css/
│   └── style.css       # Sistem desain visual berkelas (Glassmorphism, Dark Slate, Micro-animations)
│
└── js/
    └── app.js          # Logika native Vanilla JS dengan komentar lengkap bahasa Indonesia di setiap baris
```

---

## 3. Skema Data (`file.json`)

Setiap objek barang dalam array inventaris memiliki struktur atribut standar sebagai berikut:

```json
{
  "id": "item-1719800000000",
  "sku": "INV-EL-001",
  "name": "MacBook Pro M3 16 Inch",
  "category": "Elektronik",
  "quantity": 12,
  "minStock": 5,
  "price": 38500000,
  "unit": "Unit",
  "supplier": "PT iBox Indonesia",
  "updatedAt": "2026-06-28",
  "notes": "Stok gudang utama lantai 2"
}
```

| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | String | ID unik berbasis waktu (`item-${Date.now()}`) |
| `sku` | String | Kode identifikasi stok barang (wajib & unik) |
| `name` | String | Nama lengkap barang inventaris |
| `category`| String | Kategori barang (dipakai untuk filter dinamis) |
| `quantity`| Number | Kuantitas stok yang tersedia saat ini |
| `minStock`| Number | Batas peringatan stok menipis (*Low Stock*) |
| `price` | Number | Harga satuan dalam Rupiah (Rp) |
| `unit` | String | Satuan barang (Unit, Pcs, Box, Roll, dll.) |
| `supplier`| String | Nama suplier atau distributor penyedia |
| `updatedAt`|String | Tanggal terakhir data/stok diperbarui (YYYY-MM-DD) |
| `notes` | String | Catatan tambahan atau lokasi rak gudang |

---

## 4. Fitur CRUD Lengkap

### 1. Create (Tambah Barang Baru)
- Dijalankan melalui metode `app.showAddModal()` dan diproses di `app.handleFormSubmit(e)`.
- **Validasi**: Melakukan pengecekan duplikasi kode SKU agar tidak ada SKU ganda dalam sistem.
- **Persistence**: Objek baru ditambahkan ke awal array (`this.items.unshift(newItem)`), lalu `saveToStorage()` dipanggil untuk menulis ke `localStorage` dan memperbarui Debugger.

### 2. Read, Search, Filter & Sort (Baca & Penyaringan Data)
- Dijalankan melalui metode `app.getFilteredAndSortedItems()`.
- **Pencarian Live**: Mencari mencocokkan kata kunci pada field `name` atau `sku`.
- **Filter Kategori Dinamis**: Mengambil daftar kategori unik dari data barang yang aktif.
- **Evaluasi Status Stok**:
  - **In Stock** (Hijau): `quantity > minStock`
  - **Low Stock** (Kuning): `quantity <= minStock` dan `quantity > 0`
  - **Out of Stock** (Merah): `quantity === 0`

### 3. Update (Perbaruan Data & Stok Cepat)
- **Edit Spesifikasi Lengkap**: Menggunakan modal yang dipicu oleh `app.showEditModal(id)`. Pengguna dapat merubah harga, nama, suplier, dan catatan.
- **Quick Stock Adjustment (`+` / `-`)**: Pada kolom tabel, terdapat tombol `+` dan `-` yang memanggil `app.adjustStock(id, delta)`. Logika ini langsung memperbarui angka stok dan tanggal update (`updatedAt`) dalam hitungan milidetik.

### 4. Delete (Penghapusan Barang)
- Dipicu oleh tombol hapus di tabel yang membuka modal konfirmasi `app.showDeleteModal(id)`.
- Jika dikonfirmasi, metode `app.confirmDelete()` menyaring array (`items.filter(...)`) dan menghapus item dari memori dan penyimpanan.

---

## 5. Cara Menjalankan & Debugging Tanpa Backend

Karena aplikasi ini 100% Native HTML/CSS/JS:
1. **Cara Buka**: Anda dapat langsung mengklik ganda file `index.html` di penjelajah file Windows atau menggunakan **Live Server** di Visual Studio Code.
2. **Cara Debugging `file.json`**:
   - **Opsi 1 (UI Debugger)**: Klik tombol **"Live JSON Debugger"** di pojok kanan atas aplikasi. Anda akan melihat isi lengkap `file.json` yang terformat rapi secara real-time. Anda juga bisa mengklik **"Salin JSON"** atau **"Reset ke Sampel Awal"**.
   - **Opsi 2 (Export ke Komputer)**: Klik tombol **"Export file.json"** untuk mengunduh salinan aktual database ke hard drive Anda dan membukanya di editor teks favorit Anda.
   - **Opsi 3 (Import Data)**: Jika Anda mengedit file `file.json` secara manual di VSCode, klik tombol **"Import file.json"** di website untuk langsung memuat perubahan tersebut ke dalam aplikasi!
