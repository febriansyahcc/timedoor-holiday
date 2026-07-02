/**
 * ============================================================================
 * NEXUS INVENTORY MANAGEMENT SYSTEM - LOGIKA JAVASCRIPT FULL CRUD NATIVE
 * ============================================================================
 * File ini berisi seluruh logika manipulasi data inventaris (Create, Read, Update, Delete)
 * beroperasi secara native di browser tanpa server backend.
 * Penyimpanan disinkronkan secara otomatis ke localStorage dan dapat diekspor/diimpor
 * secara langsung sebagai database `file.json`.
 * ============================================================================
 */

class NexusInventoryApp {
    /**
     * Konstruktor kelas aplikasi.
     * Menginisialisasi state utama aplikasi untuk menampung data barang dan filter.
     */
    constructor() {
        // Array utama untuk menyimpan seluruh objek barang inventaris
        this.items = [];
        
        // Objek untuk menampung status filter dan pengurutan yang sedang aktif
        this.filters = {
            searchQuery: '',     // Kata kunci pencarian nama atau SKU
            category: 'ALL',     // Kategori yang dipilih
            status: 'ALL',       // Status stok (IN_STOCK, LOW_STOCK, OUT_OF_STOCK)
            sortBy: 'NAME_ASC'   // Metode pengurutan data tabel
        };

        // Kunci penyimpanan (Storage Key) untuk localStorage browser
        this.storageKey = 'nexus_inventory_native_db';
        this.categoryStorageKey = 'nexus_inventory_native_categories';

        // Daftar kategori produk
        this.categories = [];

        // Menampung ID barang yang sedang diproses untuk operasi Detail atau Hapus
        this.selectedItemId = null;
    }

    /**
     * Fungsi inisialisasi awal saat halaman web selesai dimuat.
     * Bertugas memuat data dari database lokal atau file.json, merender UI, dan memasang event listener.
     */
    async init() {
        // 1. Muat data inventaris dan kategori
        await this.loadInitialData();
        await this.loadCategoryData();

        // 2. Pasang semua pendengar acara (Event Listeners) untuk interaksi antarmuka pengguna
        this.setupEventListeners();

        // 3. Render komponen-komponen visual utama aplikasi
        this.renderAll();

        // 4. Render ikon SVG Lucide di seluruh dokumen
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }

        console.log('[NexusStock] Aplikasi berhasil diinisialisasi secara native.');
    }

    /**
     * LOGIKA DATA: Memuat data awal dari LocalStorage atau file database file.json
     */
    async loadInitialData() {
        // Mengecek apakah data sudah pernah disimpan sebelumnya di localStorage browser
        const savedData = localStorage.getItem(this.storageKey);

        if (savedData) {
            try {
                // Parsing string JSON dari localStorage menjadi array objek JavaScript
                this.items = JSON.parse(savedData);
                console.log('[Data] Berhasil memuat data dari LocalStorage.');
                return;
            } catch (error) {
                console.error('[Error] Gagal memvalidasi data localStorage, memuat ulang dari file.json...', error);
            }
        }

        // Jika localStorage kosong, coba ambil data dari database sampel lokal 'file.json'
        try {
            const response = await fetch('file.json');
            if (response.ok) {
                this.items = await response.json();
                // Simpan data sampel yang baru diparse ke dalam localStorage agar persisten
                this.saveToStorage();
                console.log('[Data] Berhasil memuat database sampel dari file.json.');
            } else {
                throw new Error('Respons jaringan tidak OK');
            }
        } catch (fetchError) {
            console.warn('[Peringatan] Gagal memuat file.json melalui HTTP (mungkin dibuka via protokol file://). Menggunakan data sampel cadangan.');
            // Data sampel cadangan jika file.json tidak dapat diakses langsung oleh protokol file://
            this.items = this.getDefaultSampleData();
            this.saveToStorage();
        }
    }

    /**
     * LOGIKA DATA KATEGORI: Memuat data kategori dari LocalStorage atau menginisialisasi dengan data default
     */
    async loadCategoryData() {
        const savedCategories = localStorage.getItem(this.categoryStorageKey);
        if (savedCategories) {
            try {
                this.categories = JSON.parse(savedCategories);
                console.log('[Data] Berhasil memuat data kategori dari LocalStorage.');
                return;
            } catch (error) {
                console.error('[Error] Gagal memvalidasi data kategori localStorage.', error);
            }
        }
        // Fallback ke kategori default
        this.categories = [
            { id: 'cat-1', name: 'Elektronik', description: 'Perangkat keras komputer, laptop, dan gadget' },
            { id: 'cat-2', name: 'Aksesoris', description: 'Perlengkapan tambahan pendukung kerja' },
            { id: 'cat-3', name: 'Jaringan', description: 'Perangkat jaringan, switch, router, dan kabel' },
            { id: 'cat-4', name: 'Perkantoran', description: 'Alat tulis kantor dan keperluan harian' },
            { id: 'cat-5', name: 'Umum', description: 'Kategori default untuk barang umum' }
        ];
        this.saveCategoriesToStorage();
    }

    saveCategoriesToStorage() {
        localStorage.setItem(this.categoryStorageKey, JSON.stringify(this.categories));
    }

    /**
     * LOGIKA PERSISTENCE: Menyimpan array barang ke LocalStorage browser
     * Fungsi ini dipanggil setiap kali ada modifikasi data (CRUD Create, Update, Delete).
     */
    saveToStorage() {
        // Mengubah array objek items menjadi string JSON berformat rapi
        localStorage.setItem(this.storageKey, JSON.stringify(this.items));
        
        // Memperbarui tampilan Live JSON Debugger bila modal sedang aktif atau tersedia
        this.updateDebuggerView();
    }

    /**
     * LOGIKA RENDER UTAMA: Memperbarui seluruh komponen antarmuka pengguna secara serentak.
     */
    renderAll() {
        // 1. Render kartu statistik dasbor KPI (Total barang, nilai, low stock, out of stock)
        this.renderDashboardStats();

        // 2. Perbarui daftar opsi filter kategori di toolbar berdasarkan data yang ada
        this.renderCategoryOptions();

        // 3. Render tabel inventaris utama berdasarkan filter & urutan aktif
        this.renderInventoryTable();

        // 4. Perbarui ikon-ikon Lucide yang baru ditambahkan ke DOM
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    /**
     * LOGIKA KALKULASI DASBOR: Menghitung statistik inventaris dan merender ke UI dasbor.
     */
    renderDashboardStats() {
        // Menghitung jumlah total jenis barang (SKU unik)
        const totalItems = this.items.length;

        // Menghitung total nilai finansial dari seluruh stok (kuantitas dikalikan harga satuan)
        const totalValue = this.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);

        // Menghitung jumlah barang dengan kondisi stok menipis (stok <= batas minimum, tapi > 0)
        const lowStockCount = this.items.filter(item => item.quantity <= item.minStock && item.quantity > 0).length;

        // Menghitung jumlah barang dengan kondisi stok habis total (stok == 0)
        const outOfStockCount = this.items.filter(item => item.quantity === 0).length;

        // Memasukkan angka hasil kalkulasi ke elemen DOM stat-card
        document.getElementById('statTotalItems').textContent = totalItems.toLocaleString('id-ID');
        document.getElementById('statTotalValue').textContent = this.formatRupiah(totalValue);
        document.getElementById('statLowStock').textContent = lowStockCount.toLocaleString('id-ID');
        document.getElementById('statOutOfStock').textContent = outOfStockCount.toLocaleString('id-ID');
    }

    /**
     * LOGIKA FILTER KATEGORI: Mengambil daftar kategori unik dari data barang untuk elemen dropdown.
     */
    renderCategoryOptions() {
        const categorySelect = document.getElementById('filterCategory');
        const currentSelection = categorySelect.value;

        // Ambil nama dari this.categories, gabungkan juga dengan kategori di items jika ada yang belum terdaftar
        const catNames = this.categories ? this.categories.map(c => c.name) : [];
        this.items.forEach(item => {
            if (item.category && !catNames.includes(item.category)) {
                catNames.push(item.category);
            }
        });

        const categories = ['ALL', ...catNames];

        // Membangun string opsi HTML untuk dropdown filter
        categorySelect.innerHTML = categories.map(cat => {
            if (cat === 'ALL') {
                return `<option value="ALL">Semua Kategori</option>`;
            }
            return `<option value="${cat}">${cat}</option>`;
        }).join('');

        // Mengembalikan pilihan pengguna sebelumnya jika masih ada di daftar
        categorySelect.value = categories.includes(currentSelection) ? currentSelection : 'ALL';

        // Perbarui juga dropdown Kategori pada form barang (#itemCategory)
        const itemCategorySelect = document.getElementById('itemCategory');
        if (itemCategorySelect) {
            const currentItemCat = itemCategorySelect.value;
            itemCategorySelect.innerHTML = `<option value="" disabled selected>Pilih Kategori</option>` + 
                catNames.map(cat => `<option value="${cat}">${cat}</option>`).join('');
            if (currentItemCat && catNames.includes(currentItemCat)) {
                itemCategorySelect.value = currentItemCat;
            }
        }
    }

    /**
     * LOGIKA EVALUASI STATUS STOK: Menentukan status visual berdasarkan jumlah stok & batas minimum.
     * @param {Object} item - Objek barang
     * @returns {Object} { label, class, code }
     */
    evaluateStockStatus(item) {
        if (item.quantity === 0) {
            return { label: 'Habis (Out of Stock)', cssClass: 'status-out', code: 'OUT_OF_STOCK' };
        } else if (item.quantity <= item.minStock) {
            return { label: 'Menipis (Low Stock)', cssClass: 'status-low', code: 'LOW_STOCK' };
        } else {
            return { label: 'Tersedia (In Stock)', cssClass: 'status-in', code: 'IN_STOCK' };
        }
    }

    /**
     * LOGIKA READ & FILTER (CRUD READ): Menyaring dan mengurutkan data sebelum dirender ke tabel.
     */
    getFilteredAndSortedItems() {
        // 1. Proses Penyaringan (Filtering)
        let filtered = this.items.filter(item => {
            // Evaluasi pencarian kata kunci pada SKU atau Nama Barang (Case Insensitive)
            const query = this.filters.searchQuery.toLowerCase().trim();
            const matchSearch = query === '' || 
                item.name.toLowerCase().includes(query) || 
                item.sku.toLowerCase().includes(query);

            // Evaluasi filter berdasarkan Kategori
            const matchCategory = this.filters.category === 'ALL' || item.category === this.filters.category;

            // Evaluasi filter berdasarkan Status Stok
            const itemStatus = this.evaluateStockStatus(item).code;
            const matchStatus = this.filters.status === 'ALL' || itemStatus === this.filters.status;

            // Barang lolos filter apabila memenuhi ketiga kriteria di atas
            return matchSearch && matchCategory && matchStatus;
        });

        // 2. Proses Pengurutan (Sorting)
        filtered.sort((a, b) => {
            switch (this.filters.sortBy) {
                case 'NAME_ASC':
                    return a.name.localeCompare(b.name);
                case 'NAME_DESC':
                    return b.name.localeCompare(a.name);
                case 'STOCK_DESC':
                    return b.quantity - a.quantity;
                case 'STOCK_ASC':
                    return a.quantity - b.quantity;
                case 'PRICE_DESC':
                    return b.price - a.price;
                case 'PRICE_ASC':
                    return a.price - b.price;
                default:
                    return 0;
            }
        });

        return filtered;
    }

    /**
     * LOGIKA RENDER TABEL: Menyusun baris HTML untuk setiap barang yang lolos filter.
     */
    renderInventoryTable() {
        const tableBody = document.getElementById('tableBody');
        const emptyState = document.getElementById('emptyState');
        const processedItems = this.getFilteredAndSortedItems();

        // Tampilkan status kosong jika tidak ada barang yang sesuai kriteria pencarian/filter
        if (processedItems.length === 0) {
            tableBody.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        // Sembunyikan status kosong jika terdapat baris data
        emptyState.style.display = 'none';

        // Bangun baris tabel secara dinamis menggunakan Template Literal HTML
        tableBody.innerHTML = processedItems.map(item => {
            // Evaluasi status visual barang
            const status = this.evaluateStockStatus(item);

            return `
                <tr>
                    <td>
                        <span class="sku-badge">${item.sku}</span>
                    </td>
                    <td class="item-name-cell">${item.name}</td>
                    <td>
                        <span class="category-tag">${item.category}</span>
                    </td>
                    <td class="text-right">${this.formatRupiah(item.price)}</td>
                    <td class="text-center">
                        <div class="stock-ctrl-box">
                            <button class="btn-stock-adj" onclick="app.adjustStock('${item.id}', -1)" title="Kurangi Stok 1">
                                <i data-lucide="minus" class="icon-xs"></i>
                            </button>
                            <span class="stock-qty-text">${item.quantity}</span>
                            <span class="text-muted text-xs">${item.unit}</span>
                            <button class="btn-stock-adj" onclick="app.adjustStock('${item.id}', 1)" title="Tambah Stok 1">
                                <i data-lucide="plus" class="icon-xs"></i>
                            </button>
                        </div>
                    </td>
                    <td class="text-center">
                        <span class="status-pill ${status.cssClass}">${status.label}</span>
                    </td>
                    <td>${item.supplier || '-'}</td>
                    <td class="text-center">
                        <div class="table-actions">
                            <button class="btn-icon" onclick="app.showDetailModal('${item.id}')" title="Lihat Detail Spesifikasi">
                                <i data-lucide="eye" class="icon-xs"></i>
                            </button>
                            <button class="btn-icon" onclick="app.showEditModal('${item.id}')" title="Edit Data Barang">
                                <i data-lucide="edit-3" class="icon-xs"></i>
                            </button>
                            <button class="btn-icon delete" onclick="app.showDeleteModal('${item.id}')" title="Hapus Barang">
                                <i data-lucide="trash-2" class="icon-xs"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    /**
     * LOGIKA CRUD CREATE / UPDATE: Menangani pengiriman formulir modal barang.
     * @param {Event} e - Submit event dari form
     */
    handleFormSubmit(e) {
        // Mencegah perilaku default browser refresh saat form di-submit
        e.preventDefault();

        // Mengambil nilai input dari elemen DOM form
        const idField = document.getElementById('itemId').value;
        const sku = document.getElementById('itemSku').value.trim();
        const name = document.getElementById('itemName').value.trim();
        const category = document.getElementById('itemCategory').value.trim();
        const supplier = document.getElementById('itemSupplier').value.trim();
        const quantity = parseInt(document.getElementById('itemQuantity').value, 10);
        const minStock = parseInt(document.getElementById('itemMinStock').value, 10);
        const unit = document.getElementById('itemUnit').value;
        const price = parseFloat(document.getElementById('itemPrice').value);
        const notes = document.getElementById('itemNotes').value.trim();

        // Validasi input wajib tidak boleh kosong
        if (!sku || !name || !category || isNaN(quantity) || isNaN(price)) {
            this.showToast('Harap lengkapi semua kolom wajib dengan format yang benar.', 'error');
            return;
        }

        const nowFormatted = new Date().toISOString().split('T')[0];

        // Cek apakah ini operasi UPDATE (idField ada) atau CREATE (idField kosong)
        if (idField) {
            // --- LOGIKA UPDATE (CRUD UPDATE) ---
            const itemIndex = this.items.findIndex(item => item.id === idField);
            if (itemIndex !== -1) {
                // Memperbarui atribut objek barang di indeks yang ditemukan
                this.items[itemIndex] = {
                    ...this.items[itemIndex],
                    sku,
                    name,
                    category,
                    supplier,
                    quantity,
                    minStock,
                    unit,
                    price,
                    notes,
                    updatedAt: nowFormatted
                };
                this.showToast(`Data barang "${name}" berhasil diperbarui.`, 'success');
            }
        } else {
            // --- LOGIKA CREATE (CRUD CREATE) ---
            // Validasi duplikasi kode SKU
            const isSkuExists = this.items.some(item => item.sku.toLowerCase() === sku.toLowerCase());
            if (isSkuExists) {
                this.showToast(`Kode SKU "${sku}" sudah terdaftar. Gunakan SKU unik lain.`, 'error');
                return;
            }

            // Membangun objek barang baru dengan ID unik berbasis waktu
            const newItem = {
                id: `item-${Date.now()}`,
                sku,
                name,
                category,
                quantity,
                minStock,
                price,
                unit,
                supplier,
                updatedAt: nowFormatted,
                notes
            };

            // Menambahkan barang baru ke urutan pertama array
            this.items.unshift(newItem);
            this.showToast(`Barang baru "${name}" berhasil ditambahkan ke inventaris.`, 'success');
        }

        // 1. Simpan perubahan ke penyimpanan persisten (localStorage)
        this.saveToStorage();

        // 2. Perbarui seluruh tampilan UI
        this.renderAll();

        // 3. Tutup modal form dan reset formulir
        this.closeModal('itemModal');
    }

    /**
     * LOGIKA UPDATE CEPAT: Menambah atau mengurangi stok langsung dari tabel (+1 / -1).
     * @param {string} id - ID barang
     * @param {number} delta - Jumlah penyesuaian (+1 atau -1)
     */
    adjustStock(id, delta) {
        // Mencari referensi objek barang di dalam array
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        // Menghitung stok baru (tidak boleh kurang dari 0)
        const newQty = item.quantity + delta;
        if (newQty < 0) {
            this.showToast('Kuantitas stok tidak boleh bernilai negatif.', 'error');
            return;
        }

        // Memperbarui nilai kuantitas dan tanggal pembaruan
        item.quantity = newQty;
        item.updatedAt = new Date().toISOString().split('T')[0];

        // Simpan ke storage dan re-render tabel agar status visual langsung berubah
        this.saveToStorage();
        this.renderAll();
    }

    /**
     * LOGIKA CRUD DELETE: Menghapus barang dari database array berdasarkan konfirmasi.
     */
    confirmDelete() {
        if (!this.selectedItemId) return;

        // Mencari barang yang akan dihapus untuk notifikasi
        const targetItem = this.items.find(i => i.id === this.selectedItemId);
        const itemName = targetItem ? targetItem.name : 'Barang';

        // Menyaring array items, membuang item dengan ID yang dipilih
        this.items = this.items.filter(item => item.id !== this.selectedItemId);

        // Reset ID terpilih
        this.selectedItemId = null;

        // Simpan perubahan dan render ulang antarmuka
        this.saveToStorage();
        this.renderAll();

        // Tutup modal konfirmasi
        this.closeModal('deleteModal');
        this.showToast(`Barang "${itemName}" berhasil dihapus dari database.`, 'success');
    }

    /**
     * LOGIKA MODAL TAMBAH: Menyiapkan form kosong untuk penambahan barang baru.
     */
    showAddModal() {
        document.getElementById('modalFormTitle').textContent = 'Tambah Barang Baru';
        document.getElementById('itemForm').reset();
        document.getElementById('itemId').value = '';
        if (document.getElementById('itemCategory').options.length > 0) {
            document.getElementById('itemCategory').selectedIndex = 0;
        }
        this.openModal('itemModal');
    }

    /**
     * LOGIKA MODAL EDIT (CRUD READ SINGLE FOR UPDATE): Memuat data barang ke dalam form modal.
     * @param {string} id - ID barang yang akan diedit
     */
    showEditModal(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        // Mengisi elemen form modal dengan data barang eksisting
        document.getElementById('modalFormTitle').textContent = 'Edit Data Barang';
        document.getElementById('itemId').value = item.id;
        document.getElementById('itemSku').value = item.sku;
        document.getElementById('itemName').value = item.name;
        document.getElementById('itemCategory').value = item.category;
        document.getElementById('itemSupplier').value = item.supplier || '';
        document.getElementById('itemQuantity').value = item.quantity;
        document.getElementById('itemMinStock').value = item.minStock;
        document.getElementById('itemUnit').value = item.unit;
        document.getElementById('itemPrice').value = item.price;
        document.getElementById('itemNotes').value = item.notes || '';

        this.openModal('itemModal');
    }

    /**
     * LOGIKA MODAL DETAIL (CRUD READ SINGLE): Menampilkan rincian lengkap barang di modal spesifikasi.
     * @param {string} id - ID barang
     */
    showDetailModal(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        // Evaluasi status stok
        const status = this.evaluateStockStatus(item);
        const totalAset = item.quantity * item.price;

        // Menyusun rincian HTML spesifikasi barang
        document.getElementById('detailContent').innerHTML = `
            <div class="detail-row">
                <span class="detail-label">Kode SKU</span>
                <span class="detail-val sku-badge">${item.sku}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Nama Barang</span>
                <span class="detail-val">${item.name}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Kategori</span>
                <span class="detail-val">${item.category}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Status Stok</span>
                <span class="status-pill ${status.cssClass}">${status.label}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Kuantitas Saat Ini</span>
                <span class="detail-val">${item.quantity} ${item.unit}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Batas Peringatan Minimum</span>
                <span class="detail-val">${item.minStock} ${item.unit}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Harga Satuan</span>
                <span class="detail-val">${this.formatRupiah(item.price)}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Total Nilai Aset Item Ini</span>
                <span class="detail-val text-accent" style="color: var(--accent-cyan); font-size: 1.05rem;">${this.formatRupiah(totalAset)}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Suplier Penyedia</span>
                <span class="detail-val">${item.supplier || 'Tidak dispesifikasikan'}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Pembaruan Terakhir</span>
                <span class="detail-val">${item.updatedAt || '-'}</span>
            </div>
            <div class="detail-row" style="flex-direction: column; gap: 0.4rem;">
                <span class="detail-label">Catatan & Lokasi Rak</span>
                <p class="detail-val" style="background: rgba(15,23,42,0.6); padding: 0.75rem; border-radius: 8px; font-weight: normal; color: var(--text-secondary);">${item.notes || 'Tidak ada catatan khusus.'}</p>
            </div>
        `;

        // Atur tombol Edit di dalam modal detail untuk langsung mengarah ke barang ini
        document.getElementById('btnDetailEdit').onclick = () => {
            this.closeModal('detailModal');
            this.showEditModal(id);
        };

        this.openModal('detailModal');
    }

    /**
     * LOGIKA MODAL HAPUS: Menyiapkan konfirmasi penghapusan barang.
     * @param {string} id - ID barang yang akan dihapus
     */
    showDeleteModal(id) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        // Menyimpan ID barang yang dipilih ke state kelas
        this.selectedItemId = id;
        document.getElementById('deleteItemNameText').textContent = `${item.name} (${item.sku})`;
        this.openModal('deleteModal');
    }

    /**
     * ==========================================================================
     * LOGIKA CRUD KATEGORI PRODUK
     * ==========================================================================
     */
    openCategoryModal() {
        this.resetCategoryForm();
        this.renderCategoryTable();
        this.openModal('categoryModal');
    }

    resetCategoryForm() {
        document.getElementById('categoryForm').reset();
        document.getElementById('categoryId').value = '';
        document.getElementById('categoryEditNotice').style.display = 'none';
        document.getElementById('textSaveCategory').textContent = 'Tambah';
        document.getElementById('iconSaveCategory').setAttribute('data-lucide', 'plus');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    renderCategoryTable() {
        const tableBody = document.getElementById('categoryTableBody');
        if (!tableBody) return;

        if (this.categories.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-4">Belum ada data kategori. Silakan tambahkan kategori baru.</td></tr>`;
            return;
        }

        tableBody.innerHTML = this.categories.map(cat => {
            const itemCount = this.items.filter(item => item.category === cat.name).length;

            return `
                <tr>
                    <td class="font-medium">${cat.name}</td>
                    <td class="text-muted text-sm">${cat.description || '-'}</td>
                    <td class="text-center">
                        <span class="category-badge-count">${itemCount} Barang</span>
                    </td>
                    <td class="text-center">
                        <div class="table-actions">
                            <button type="button" class="btn-icon" onclick="app.editCategory('${cat.id}')" title="Edit Kategori">
                                <i data-lucide="edit-3" class="icon-xs"></i>
                            </button>
                            <button type="button" class="btn-icon delete" onclick="app.deleteCategory('${cat.id}')" title="Hapus Kategori">
                                <i data-lucide="trash-2" class="icon-xs"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    handleCategorySubmit(e) {
        e.preventDefault();
        const idField = document.getElementById('categoryId').value;
        const name = document.getElementById('categoryName').value.trim();
        const description = document.getElementById('categoryDesc').value.trim();

        if (!name) {
            this.showToast('Nama kategori tidak boleh kosong!', 'error');
            return;
        }

        const existingCat = this.categories.find(c => c.name.toLowerCase() === name.toLowerCase() && c.id !== idField);
        if (existingCat) {
            this.showToast(`Kategori dengan nama "${name}" sudah ada!`, 'error');
            return;
        }

        if (idField) {
            const catIndex = this.categories.findIndex(c => c.id === idField);
            if (catIndex !== -1) {
                const oldName = this.categories[catIndex].name;
                this.categories[catIndex].name = name;
                this.categories[catIndex].description = description;

                if (oldName !== name) {
                    let updatedItemsCount = 0;
                    this.items.forEach(item => {
                        if (item.category === oldName) {
                            item.category = name;
                            updatedItemsCount++;
                        }
                    });
                    if (updatedItemsCount > 0) {
                        this.saveToStorage();
                    }
                }

                this.showToast(`Kategori "${name}" berhasil diperbarui.`, 'success');
            }
        } else {
            const newCat = {
                id: 'cat-' + Date.now(),
                name: name,
                description: description
            };
            this.categories.push(newCat);
            this.showToast(`Kategori "${name}" berhasil ditambahkan.`, 'success');
        }

        this.saveCategoriesToStorage();
        this.renderCategoryTable();
        this.renderCategoryOptions();
        this.renderInventoryTable();
        this.resetCategoryForm();
    }

    editCategory(id) {
        const cat = this.categories.find(c => c.id === id);
        if (!cat) return;

        document.getElementById('categoryId').value = cat.id;
        document.getElementById('categoryName').value = cat.name;
        document.getElementById('categoryDesc').value = cat.description || '';
        document.getElementById('categoryEditNotice').style.display = 'flex';
        document.getElementById('textSaveCategory').textContent = 'Simpan';
        document.getElementById('iconSaveCategory').setAttribute('data-lucide', 'save');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    deleteCategory(id) {
        const cat = this.categories.find(c => c.id === id);
        if (!cat) return;

        const itemsInCat = this.items.filter(item => item.category === cat.name);
        
        if (itemsInCat.length > 0) {
            const confirmMsg = `Kategori "${cat.name}" saat ini digunakan oleh ${itemsInCat.length} barang.\n\nJika kategori dihapus, barang-barang tersebut akan dialihkan ke kategori "Umum". Lanjutkan?`;
            if (!confirm(confirmMsg)) return;

            let umumCat = this.categories.find(c => c.name === 'Umum');
            if (!umumCat && cat.name !== 'Umum') {
                umumCat = { id: 'cat-' + Date.now(), name: 'Umum', description: 'Kategori default' };
                this.categories.push(umumCat);
            }

            this.items.forEach(item => {
                if (item.category === cat.name) {
                    item.category = 'Umum';
                }
            });
            this.saveToStorage();
        } else {
            if (!confirm(`Apakah Anda yakin ingin menghapus kategori "${cat.name}"?`)) return;
        }

        this.categories = this.categories.filter(c => c.id !== id);
        this.saveCategoriesToStorage();
        this.renderCategoryTable();
        this.renderCategoryOptions();
        this.renderInventoryTable();
        this.showToast(`Kategori "${cat.name}" berhasil dihapus.`, 'success');
    }

    /**
     * LOGIKA EXPORT FILE.JSON: Mengunduh array barang terbaru menjadi file database file.json langsung ke PC.
     */
    exportToFileJson() {
        // Mengonversi seluruh state array menjadi format string JSON dengan indentasi 2 spasi agar mudah dibaca
        const jsonString = JSON.stringify(this.items, null, 2);

        // Membuat objek Blob bertipe aplikasi JSON
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        // Membangun elemen anchor tersembunyi untuk memicu pengunduhan file
        const a = document.createElement('a');
        a.href = url;
        a.download = 'file.json'; // Nama file default
        document.body.appendChild(a);
        a.click();

        // Membersihkan elemen dari memori
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('Database berhasil diekspor dan diunduh sebagai file.json.', 'info');
    }

    /**
     * LOGIKA IMPORT FILE.JSON: Membaca file database JSON eksternal dari perangkat pengguna.
     * @param {Event} e - Change event dari elemen input file
     */
    importFromFileJson(e) {
        const file = e.target.files[0];
        if (!file) return;

        // Inisialisasi pembaca file HTML5 FileReader
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                // Parsing isi teks file JSON menjadi array
                const importedData = JSON.parse(event.target.result);

                // Validasi sederhana: pastikan hasil impor berupa Array yang memiliki elemen valid
                if (!Array.isArray(importedData)) {
                    throw new Error('Struktur file.json harus berupa Array JSON.');
                }

                // Mengganti state item dengan data impor
                this.items = importedData;

                // Simpan ke localStorage & re-render tampilan
                this.saveToStorage();
                this.renderAll();
                this.showToast(`Berhasil memuat ${importedData.length} barang dari file.json.`, 'success');
            } catch (err) {
                console.error('[Error Import]', err);
                this.showToast('Gagal memuat file. Format JSON tidak valid atau rusak.', 'error');
            }
        };

        // Mulai membaca file sebagai teks
        reader.readAsText(file);

        // Reset input agar pengguna bisa memilih file yang sama jika diperlukan
        e.target.value = '';
    }

    /**
     * LOGIKA LIVE JSON DEBUGGER: Memperbarui tampilan output JSON secara real-time.
     */
    updateDebuggerView() {
        const outputElem = document.getElementById('jsonDebuggerOutput');
        if (outputElem) {
            // Merender representasi JSON berformat rapi langsung ke panel debug
            outputElem.textContent = JSON.stringify(this.items, null, 2);
        }
    }

    /**
     * LOGIKA RESET SAMPEL: Mengembalikan database ke sampel awal untuk pengujian.
     */
    resetToSampleData() {
        this.items = this.getDefaultSampleData();
        this.saveToStorage();
        this.renderAll();
        this.showToast('Database telah direset ke data sampel awal.', 'info');
    }

    /**
     * UTILITAS MODAL: Membuka modal dengan animasi smooth.
     * @param {string} modalId - ID elemen modal
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            if (modalId === 'debuggerModal') {
                this.updateDebuggerView();
            }
        }
    }

    /**
     * UTILITAS MODAL: Menutup modal dengan animasi smooth.
     * @param {string} modalId - ID elemen modal
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
        }
    }

    /**
     * UTILITAS FORMAT RUPIAH: Mengubah angka numerik menjadi format mata uang IDR rapi.
     * @param {number} number - Angka nominal
     * @returns {string} Contoh: Rp 38.500.000
     */
    formatRupiah(number) {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(number || 0);
    }

    /**
     * UTILITAS TOAST NOTIFICATION: Menampilkan pesan notifikasi melayang sementara.
     * @param {string} message - Isi pesan
     * @param {string} type - 'success', 'error', atau 'info'
     */
    showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconName = 'check-circle';
        if (type === 'error') iconName = 'alert-circle';
        if (type === 'info') iconName = 'info';

        toast.innerHTML = `
            <i data-lucide="${iconName}" class="icon-sm"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);
        if (typeof lucide !== 'undefined') lucide.createIcons();

        // Otomatis menghapus elemen toast setelah 3,5 detik
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

    /**
     * DATA SAMPEL BAWAAN: Digunakan saat fallback pertama kali jika file.json eksternal belum diakses.
     */
    getDefaultSampleData() {
        return [
            {
                id: "item-101",
                sku: "INV-EL-001",
                name: "MacBook Pro M3 16 Inch",
                category: "Elektronik",
                quantity: 12,
                minStock: 5,
                price: 38500000,
                unit: "Unit",
                supplier: "PT iBox Indonesia",
                updatedAt: "2026-06-28",
                notes: "Stok gudang utama lantai 2"
            },
            {
                id: "item-102",
                sku: "INV-EL-002",
                name: "Monitor LG UltraGear 27 Inch 4K",
                category: "Elektronik",
                quantity: 4,
                minStock: 6,
                price: 6800000,
                unit: "Unit",
                supplier: "PT LG Electronics Indonesia",
                updatedAt: "2026-06-29",
                notes: "Perlu segera restock karena permintaan tinggi"
            },
            {
                id: "item-103",
                sku: "INV-AK-001",
                name: "Logitech MX Master 3S Wireless Mouse",
                category: "Aksesoris",
                quantity: 25,
                minStock: 10,
                price: 1650000,
                unit: "Pcs",
                supplier: "PT Datascrip",
                updatedAt: "2026-06-30",
                notes: "Warna Graphite & Pale Gray tersedia"
            },
            {
                id: "item-104",
                sku: "INV-AK-002",
                name: "Keychron Q1 Pro Mechanical Keyboard",
                category: "Aksesoris",
                quantity: 0,
                minStock: 5,
                price: 3100000,
                unit: "Unit",
                supplier: "Keychron Official Store",
                updatedAt: "2026-06-25",
                notes: "Stok habis total, dalam proses pengiriman suplier"
            },
            {
                id: "item-105",
                sku: "INV-JR-001",
                name: "Cisco Catalyst 1000 Series 24-Port Switch",
                category: "Jaringan",
                quantity: 8,
                minStock: 3,
                price: 9200000,
                unit: "Unit",
                supplier: "PT Synnex Metrodata",
                updatedAt: "2026-06-27",
                notes: "Garansi resmi Cisco 3 tahun"
            },
            {
                id: "item-106",
                sku: "INV-PK-001",
                name: "Kertas HVS A4 PaperOne 80gsm (1 Dus)",
                category: "Perkantoran",
                quantity: 45,
                minStock: 15,
                price: 285000,
                unit: "Box",
                supplier: "CV Mitra Alat Tulis",
                updatedAt: "2026-07-01",
                notes: "Stok harian untuk keperluan printer kantor"
            }
        ];
    }

    /**
     * PEMASANGAN EVENT LISTENER: Menghubungkan elemen DOM interaktif dengan metode kelas.
     */
    setupEventListeners() {
        // --- 1. Pendengar Acara Tombol Header ---
        // Tombol Import memicu klik pada elemen input file tersembunyi
        document.getElementById('btnImportJson').addEventListener('click', () => {
            document.getElementById('importFileInput').click();
        });

        // Menangkap perubahan saat pengguna memilih file di dialog file browser
        document.getElementById('importFileInput').addEventListener('change', (e) => this.importFromFileJson(e));

        // Tombol Export mengunduh array state sebagai file.json
        document.getElementById('btnExportJson').addEventListener('click', () => this.exportToFileJson());

        // Tombol Live Debugger membuka panel inspeksi JSON
        document.getElementById('btnOpenDebugger').addEventListener('click', () => this.openModal('debuggerModal'));

        // --- 2. Pendengar Acara Toolbar & Filter ---
        // Input pencarian secara live memperbarui tabel saat diketik (dengan fungsi debounce sederhana)
        const searchInput = document.getElementById('searchInput');
        const btnClearSearch = document.getElementById('btnClearSearch');

        searchInput.addEventListener('input', (e) => {
            this.filters.searchQuery = e.target.value;
            btnClearSearch.style.display = e.target.value.trim() !== '' ? 'flex' : 'none';
            this.renderInventoryTable();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });

        // Tombol hapus pencarian
        btnClearSearch.addEventListener('click', () => {
            searchInput.value = '';
            this.filters.searchQuery = '';
            btnClearSearch.style.display = 'none';
            this.renderInventoryTable();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });

        // Filter Kategori
        document.getElementById('filterCategory').addEventListener('change', (e) => {
            this.filters.category = e.target.value;
            this.renderInventoryTable();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });

        // Filter Status Stok
        document.getElementById('filterStatus').addEventListener('change', (e) => {
            this.filters.status = e.target.value;
            this.renderInventoryTable();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });

        // Pengurutan (Sort By)
        document.getElementById('sortBy').addEventListener('change', (e) => {
            this.filters.sortBy = e.target.value;
            this.renderInventoryTable();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });

        // Tombol Tambah Barang Baru
        document.getElementById('btnAddNewItem').addEventListener('click', () => this.showAddModal());

        // Tombol Reset Filter pada Empty State
        const btnResetFilter = document.getElementById('btnResetFilter');
        if (btnResetFilter) {
            btnResetFilter.addEventListener('click', () => {
                searchInput.value = '';
                this.filters.searchQuery = '';
                this.filters.category = 'ALL';
                this.filters.status = 'ALL';
                document.getElementById('filterCategory').value = 'ALL';
                document.getElementById('filterStatus').value = 'ALL';
                btnClearSearch.style.display = 'none';
                this.renderInventoryTable();
                if (typeof lucide !== 'undefined') lucide.createIcons();
            });
        }

        // --- 3. Pendengar Acara Modal ---
        // Penanganan penutupan modal melalui tombol berkelas .btn-close-modal
        document.querySelectorAll('.btn-close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetModal = e.currentTarget.getAttribute('data-target');
                if (targetModal) this.closeModal(targetModal);
            });
        });

        // Penutupan modal saat mengklik area latar belakang (overlay)
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('active');
                }
            });
        });

        // Tombol Buka Modal Kelola Kategori
        const btnOpenCategoryModal = document.getElementById('btnOpenCategoryModal');
        if (btnOpenCategoryModal) {
            btnOpenCategoryModal.addEventListener('click', () => this.openCategoryModal());
        }

        // Form Submit Kategori
        const categoryForm = document.getElementById('categoryForm');
        if (categoryForm) {
            categoryForm.addEventListener('submit', (e) => this.handleCategorySubmit(e));
        }

        // Tombol Batal Edit Kategori
        const btnCancelEditCategory = document.getElementById('btnCancelEditCategory');
        if (btnCancelEditCategory) {
            btnCancelEditCategory.addEventListener('click', () => this.resetCategoryForm());
        }

        // Penanganan Submit Formulir Barang
        document.getElementById('itemForm').addEventListener('submit', (e) => this.handleFormSubmit(e));

        // Penanganan Konfirmasi Hapus Barang
        document.getElementById('btnConfirmDelete').addEventListener('click', () => this.confirmDelete());

        // --- 4. Pendengar Acara Panel Live Debugger ---
        document.getElementById('btnCopyJson').addEventListener('click', () => {
            const jsonText = JSON.stringify(this.items, null, 2);
            navigator.clipboard.writeText(jsonText).then(() => {
                this.showToast('Struktur JSON berhasil disalin ke clipboard!', 'success');
            });
        });

        document.getElementById('btnDownloadJsonFromDebug').addEventListener('click', () => {
            this.exportToFileJson();
        });

        document.getElementById('btnResetSampleData').addEventListener('click', () => {
            if (confirm('Apakah Anda yakin ingin mereset database ke kondisi sampel awal? Data yang Anda tambahkan sebelumnya akan digantikan.')) {
                this.resetToSampleData();
            }
        });
    }
}

// Inisialisasi instansiasi global aplikasi ketika DOM selesai dimuat
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new NexusInventoryApp();
    app.init();
});
