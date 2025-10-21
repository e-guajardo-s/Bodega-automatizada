// This file contains the JavaScript code for the project. It handles the functionality of the web page, such as event listeners and dynamic content updates.

document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('myButton');
    const output = document.getElementById('output');

    button.addEventListener('click', () => {
        output.textContent = 'Button was clicked!';
    });
});

(() => {
  // Sidebar básico
  const sidebar = document.getElementById('sidebar');
  const btn = document.getElementById('btnSidebar');
  if (sidebar && btn) {
    const close = () => { sidebar.classList.remove('open'); document.body.classList.remove('no-scroll'); btn.setAttribute('aria-expanded','false'); };
    const open  = () => { sidebar.classList.add('open');  document.body.classList.add('no-scroll');  btn.setAttribute('aria-expanded','true');  };
    btn.addEventListener('click', () => (sidebar.classList.contains('open') ? close() : open()));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  // ========== Formulario: Artículos (sin "Unidad") ==========
  function initFormularioArticulos() {
    const rows = document.getElementById('itemsRows');
    if (!rows) return;

    const inputProyecto = document.getElementById('nombreProyecto');

    // ===== Inventario: helpers y datalists (códigos y descripciones) =====
    const getFolders = () => { try { return JSON.parse(localStorage.getItem('gb_folders') || '[]'); } catch { return []; } };
    const getFolderData = () => { try { return JSON.parse(localStorage.getItem('gb_folder_data') || '{}'); } catch { return {}; } };

    const getCurrentProject = () => {
      const name = (inputProyecto?.value || '').trim();
      if (!name) return null;
      const folders = getFolders();
      return folders.find(f => f.toLowerCase() === name.toLowerCase()) || null; // case-insensitive
    };

    // Items del proyecto actual; si no hay proyecto válido, usa todos los items del inventario (únicos por código)
    const getInventoryItems = () => {
      const data = getFolderData();
      const proj = getCurrentProject();
      if (proj) return Array.isArray(data[proj]?.items) ? data[proj].items : [];
      // fallback: items de todos los proyectos (únicos por código)
      const seen = new Set(); const all = [];
      Object.values(data).forEach(p => (p.items || []).forEach(it => {
        const code = (it.codigo || '').trim();
        if (code && !seen.has(code.toLowerCase())) { seen.add(code.toLowerCase()); all.push(it); }
      }));
      return all;
    };

    const findByCode = (code) => {
      if (!code) return null;
      return getInventoryItems().find(it => (it.codigo || '').toLowerCase() === code.toLowerCase());
    };
    const findByDescription = (desc) => {
      if (!desc) return null;
      return getInventoryItems().find(it => (it.descripcion || '').toLowerCase() === desc.toLowerCase());
    };

    // Datalists compartidos
    const ensureDatalist = (id) => {
      let el = document.getElementById(id);
      if (!el) { el = document.createElement('datalist'); el.id = id; document.body.appendChild(el); }
      return el;
    };
    const codeList = ensureDatalist('invCodigosList');
    const descList = ensureDatalist('invDescripcionesList');

    const refreshLists = () => {
      codeList.innerHTML = ''; descList.innerHTML = '';
      const seenCode = new Set(); const seenDesc = new Set();
      getInventoryItems().forEach(it => {
        const code = (it.codigo || '').trim();
        const desc = (it.descripcion || '').trim();
        if (code && !seenCode.has(code.toLowerCase())) {
          seenCode.add(code.toLowerCase());
          const opt = document.createElement('option');
          opt.value = code; opt.label = desc; // se ve la descripción al sugerir
          codeList.appendChild(opt);
        }
        if (desc && !seenDesc.has(desc.toLowerCase())) {
          seenDesc.add(desc.toLowerCase());
          const opt = document.createElement('option');
          opt.value = desc; opt.label = code; // se ve el código al sugerir
          descList.appendChild(opt);
        }
      });
    };

    const refreshAllValidations = () => {
      rows.querySelectorAll('.items__row').forEach(r => {
        const [inCodigo, inDesc, inCant] = r.querySelectorAll('input');
        if (!inCodigo || !inDesc || !inCant) return;
        const byCode = findByCode(inCodigo.value.trim());
        if (byCode && inDesc.value.trim() === '') inDesc.value = byCode.descripcion || '';
        validateStockRow(inCodigo, inCant, r.querySelector('.stock-warn'));
      });
    };

    // Actualiza listas ante cambios de proyecto y de storage
    inputProyecto?.addEventListener('input', () => { refreshLists(); refreshAllValidations(); });
    window.addEventListener('storage', (e) => {
      if (e.key === 'gb_folder_data' || e.key === 'gb_folders') { refreshLists(); refreshAllValidations(); }
    });
    refreshLists();

    // ====== Tabla Artículos (creación de filas, navegación, validaciones) ======
    const allInputsEmpty = (row) =>
      Array.from(row.querySelectorAll('input')).every(i => i.type === 'number' ? i.value === '' : i.value.trim() === '');

    const createCell = (label) => {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.setAttribute('data-label', label);
      return cell;
    };

    const removeRow = (row) => {
      const index = Array.from(rows.children).indexOf(row);
      row.remove();
      if (rows.children.length === 0) {
        const r = createRow();
        rows.appendChild(r);
        r.querySelector('input')?.focus();
      } else {
        const prev = rows.children[index - 1];
        const next = rows.children[index] || rows.children[rows.children.length - 1];
        const target = prev || next;
        (target?.querySelector('input:last-of-type') || target?.querySelector('input'))?.focus();
      }
    };

    // Valida stock para una fila
    const validateStockRow = (inCodigo, inCant, warnEl) => {
      if (!warnEl) return;
      const item = findByCode(inCodigo.value.trim());
      const cant = parseFloat(inCant.value);
      const exis = item ? parseFloat(item.existencias ?? 0) : undefined;
      if (item && !Number.isNaN(cant) && cant > (Number.isNaN(exis) ? 0 : exis)) {
        const faltan = (cant - (Number.isNaN(exis) ? 0 : exis));
        warnEl.textContent = `No hay stock disponible, faltan ${faltan}`;
        warnEl.classList.remove('hidden');
        inCant.classList.add('input-error');
      } else {
        warnEl.textContent = '';
        warnEl.classList.add('hidden');
        inCant.classList.remove('input-error');
      }
    };

    const createRow = () => {
      const row = document.createElement('div');
      row.className = 'items__row items__grid';
      row.setAttribute('role', 'row');

      // Codigo
      const c1 = createCell('Codigo');
      const inCodigo = document.createElement('input');
      inCodigo.type = 'text'; inCodigo.name = 'codigo[]'; inCodigo.autocomplete = 'off';
      inCodigo.setAttribute('list', 'invCodigosList'); // sugerencias desde inventario
      c1.appendChild(inCodigo);

      // Descripción
      const c2 = createCell('Descripción');
      const inDesc = document.createElement('input');
      inDesc.type = 'text'; inDesc.name = 'descripcion[]'; inDesc.autocomplete = 'off';
      inDesc.setAttribute('list', 'invDescripcionesList'); // sugerencias desde inventario
      c2.appendChild(inDesc);

      // Cantidad + aviso
      const c3 = createCell('Cantidad');
      const inCant = document.createElement('input');
      inCant.type = 'number'; inCant.name = 'cantidad[]'; inCant.min = '0'; inCant.step = 'any';
      const warn = document.createElement('small');
      warn.className = 'stock-warn hidden';
      c3.append(inCant, warn);

      // Acciones
      const c4 = document.createElement('div');
      c4.className = 'actions';
      const btnRemove = document.createElement('button');
      btnRemove.type = 'button';
      btnRemove.className = 'btn-remove';
      btnRemove.setAttribute('aria-label', 'Eliminar fila');
      btnRemove.textContent = 'X';
      btnRemove.addEventListener('click', () => { if (rows.children.length > 1) removeRow(row); });
      c4.appendChild(btnRemove);

      row.append(c1, c2, c3, c4);

      // Autorelleno y validación
      const onCodigoChosen = () => {
        const item = findByCode(inCodigo.value.trim());
        if (item) inDesc.value = item.descripcion || '';
        validateStockRow(inCodigo, inCant, warn);
      };
      const onDescChosen = () => {
        const item = findByDescription(inDesc.value.trim());
        if (item) inCodigo.value = item.codigo || '';
        validateStockRow(inCodigo, inCant, warn);
      };

      inCodigo.addEventListener('change', onCodigoChosen);
      inCodigo.addEventListener('blur', onCodigoChosen);
      inCodigo.addEventListener('input', () => validateStockRow(inCodigo, inCant, warn));
      inDesc.addEventListener('change', onDescChosen);
      inDesc.addEventListener('blur', onDescChosen);
      inCant.addEventListener('input', () => validateStockRow(inCodigo, inCant, warn));

      // Abrir sugerencias al enfocar (al menos refresca y valida)
      [inCodigo, inDesc].forEach(inp => inp.addEventListener('focus', () => { refreshLists(); }));

      // Enter/Backspace
      const onKey = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const newRow = createRow();
          rows.appendChild(newRow);
          newRow.querySelector('input')?.focus();
          return;
        }
        if (e.key === 'Backspace') {
          const input = e.currentTarget;
          const valueEmpty = input.type === 'number' ? input.value === '' : input.value.trim() === '';
          if (valueEmpty && allInputsEmpty(row) && rows.children.length > 1) {
            e.preventDefault();
            removeRow(row);
          }
        }
      };
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('keydown', onKey));

      return row;
    };

    // Navegación con flechas (3 columnas) respetando mover el cursor
    rows.addEventListener('keydown', (e) => {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
      const inputs = Array.from(rows.querySelectorAll('input'));
      const current = document.activeElement;
      const idx = inputs.indexOf(current);
      if (idx === -1) return;
      const cols = 3; // Codigo, Descripción, Cantidad
      const atStart = () => (current.selectionStart ?? 0) === 0 && (current.selectionEnd ?? 0) === 0;
      const atEnd = () => { const len = current.value?.length ?? 0; return (current.selectionStart ?? len) === len && (current.selectionEnd ?? len) === len; };
      const focusCell = (el, pos='end') => { if (!el) return; el.focus(); if (typeof el.setSelectionRange === 'function') { const len = el.value?.length ?? 0; el.setSelectionRange(pos === 'start' ? 0 : len, pos === 'start' ? 0 : len); } };

      if (e.key === 'ArrowLeft')  { if (atStart())  { e.preventDefault(); focusCell(inputs[idx - 1], 'end'); } return; }
      if (e.key === 'ArrowRight') { if (atEnd())    { e.preventDefault(); focusCell(inputs[idx + 1], 'start'); } return; }
      if (e.key === 'ArrowDown')  { e.preventDefault(); focusCell(inputs[idx + cols], 'end'); return; }
      if (e.key === 'ArrowUp')    { e.preventDefault(); focusCell(inputs[idx - cols], 'end'); return; }
    });

    rows.closest('section')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.stopPropagation(); });

    if (!rows.children.length) rows.appendChild(createRow());

    // Botón: agregar fila (Formulario)
    const btnAdd = document.getElementById('btnAddArticulo');
    btnAdd?.addEventListener('click', () => {
      const r = createRow();
      rows.appendChild(r);
      r.querySelector('input')?.focus();
      r.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  // ========== Inventario: Proyecto (Notas + Items: Codigo, Producto, Existencias) ==========
  function initInventario() {
    const foldersEl = document.getElementById('folders');
    const inventoryList = document.getElementById('inventoryList');
    const projectDetail = document.getElementById('projectDetail');
    if (!foldersEl && !inventoryList && !projectDetail) return;

    const emptyEl = document.getElementById('foldersEmpty');
    const btnNewFolder = document.getElementById('btnNewFolder');
    const btnBackToFolders = document.getElementById('btnBackToFolders');
    const projectTitleSpan = document.getElementById('projectTitle');
    const projectNotes = document.getElementById('projectNotes');
    const btnImportXlsx = document.getElementById('btnImportXlsx');
    const inputImportXlsx = document.getElementById('importXlsx');

    const loadFolders = () => { try { return JSON.parse(localStorage.getItem('gb_folders') || '[]'); } catch { return []; } };
    const saveFolders = (list) => localStorage.setItem('gb_folders', JSON.stringify(list));
    const loadFolderData = () => { try { return JSON.parse(localStorage.getItem('gb_folder_data') || '{}'); } catch { return {}; } };
    const saveFolderData = (obj) => localStorage.setItem('gb_folder_data', JSON.stringify(obj));

    let folders = loadFolders();
    let folderData = loadFolderData();
    let currentProject = null;

    const ensureProject = (name) => {
      folderData[name] ||= { notes: '', items: [] };
      saveFolderData(folderData);
      return folderData[name];
    };
    const existsName = (name) => folders.some(f => f.toLowerCase() === name.toLowerCase());

    const renderFolders = () => {
      if (!foldersEl) return;
      foldersEl.innerHTML = '';
      if (!folders.length) { emptyEl?.classList.remove('hidden'); return; }
      emptyEl?.classList.add('hidden');

      folders.forEach((name, idx) => {
        const card = document.createElement('div');
        card.className = 'folder-card';
        card.dataset.index = String(idx);
        card.innerHTML = `
          <span class="folder-card__name"></span>
          <div class="folder-card__actions">
            <button class="btn-icon btn-icon--accent btn-rename" title="Renombrar" aria-label="Renombrar">✎</button>
            <button class="btn-icon btn-icon--danger btn-delete" title="Eliminar" aria-label="Eliminar">🗑</button>
          </div>`;
        card.querySelector('.folder-card__name').textContent = name;

        // Abrir
        card.addEventListener('click', (e) => {
          if (e.target.closest('.btn-rename, .btn-delete')) return;
          openProject(name);
        });

        // Renombrar
        card.querySelector('.btn-rename').addEventListener('click', () => {
          const current = folders[idx];
          const next = prompt('Nuevo nombre de la carpeta:', current)?.trim();
          if (!next || next === current) return;
          if (existsName(next)) { alert('Ya existe una carpeta con ese nombre.'); return; }
          folders[idx] = next; saveFolders(folders);
          const data = folderData[current];
          if (data !== undefined) { folderData[next] = data; delete folderData[current]; saveFolderData(folderData); }
          renderFolders();
        });

        // Eliminar
        card.querySelector('.btn-delete').addEventListener('click', () => {
          if (!confirm(`Eliminar la carpeta "${folders[idx]}"?`)) return;
          const removed = folders.splice(idx, 1)[0];
          saveFolders(folders);
          if (removed in folderData) { delete folderData[removed]; saveFolderData(folderData); }
          renderFolders();
        });

        foldersEl.appendChild(card);
      });
    };
    renderFolders();

    btnNewFolder?.addEventListener('click', () => {
      const name = prompt('Nombre de la carpeta:')?.trim();
      if (!name) return;
      if (existsName(name)) { alert('Ya existe una carpeta con ese nombre.'); return; }
      folders.push(name); saveFolders(folders); ensureProject(name); renderFolders();
    });

    const openProject = (name) => {
      currentProject = name;
      ensureProject(name);
      projectTitleSpan.textContent = name;
      projectNotes.value = folderData[name]?.notes || '';
      inventoryList?.classList.add('hidden');
      projectDetail?.classList.remove('hidden');
      renderProjectItems();
    };
    btnBackToFolders?.addEventListener('click', () => {
      currentProject = null;
      projectDetail?.classList.add('hidden');
      inventoryList?.classList.remove('hidden');
    });

    projectNotes?.addEventListener('input', () => {
      if (!currentProject) return;
      ensureProject(currentProject);
      folderData[currentProject].notes = projectNotes.value;
      saveFolderData(folderData);
    });

    // Items del proyecto (Codigo, Producto, Existencias)
    const emptyItem = () => ({ codigo:'', descripcion:'', existencias:'' });

    function renderProjectItems() {
      const invItemsRows = document.getElementById('invItemsRows');
      if (!invItemsRows || !currentProject) return;
      invItemsRows.innerHTML = '';
      const store = ensureProject(currentProject);
      const items = store.items && store.items.length ? store.items : [emptyItem()];

      const saveItems = (updated) => { store.items = updated; saveFolderData(folderData); };

      items.forEach((it, idx) => {
        const row = document.createElement('div');
        row.className = 'inv-items__row inv-items__grid';
        row.setAttribute('role', 'row');

        const mkCell = (label) => { const d = document.createElement('div'); d.className = 'cell'; d.setAttribute('data-label', label); return d; };
        const mkText = (val, f) => { const i=document.createElement('input'); i.type='text'; i.value=val||''; i.dataset.field=f; return i; };
        const mkNum  = (val, f) => { const i=document.createElement('input'); i.type='number'; i.value=val??''; i.min='0'; i.step='any'; i.dataset.field=f; return i; };

        const c1 = mkCell('Codigo');      const i1 = mkText(it.codigo, 'codigo');           c1.appendChild(i1);
        const c2 = mkCell('Producto');    const i2 = mkText(it.descripcion, 'descripcion');  c2.appendChild(i2);
        const c3 = mkCell('Existencias'); const i3 = mkNum(it.existencias, 'existencias');   c3.appendChild(i3);

        const c4 = document.createElement('div'); c4.className = 'actions';
        const del = document.createElement('button'); del.type='button'; del.className='btn-remove'; del.textContent='X'; del.setAttribute('aria-label','Eliminar fila');
        del.addEventListener('click', () => {
          const arr = store.items.length ? [...store.items] : [emptyItem()];
          if (arr.length <= 1) { arr[0] = emptyItem(); saveItems(arr); renderProjectItems(); return; }
          arr.splice(idx, 1); saveItems(arr); renderProjectItems();
        });
        c4.appendChild(del);

        row.append(c1,c2,c3,c4);
        invItemsRows.appendChild(row);

        // Resaltar fila si existencias < 0
        const markNeg = () => {
          const val = parseFloat(i3.value || it.existencias || 0);
          row.classList.toggle('neg-stock', !Number.isNaN(val) && val < 0);
        };
        markNeg();

        const onChange = (e) => {
          const field = e.target.dataset.field;
          const arr = store.items.length ? [...store.items] : [emptyItem()];
          arr[idx] ||= emptyItem();
          arr[idx][field] = e.target.value;
          saveItems(arr);
          if (field === 'existencias') markNeg();
        };
        [i1,i2,i3].forEach(inp => inp.addEventListener('input', onChange));

        // Enter y Backspace
        const onEnterAdd = (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const arr = store.items.length ? [...store.items] : [emptyItem()];
          arr.splice(idx + 1, 0, emptyItem());
          saveItems(arr); renderProjectItems();
          invItemsRows.children[idx + 1]?.querySelector('input')?.focus();
        };
        const rowEmpty = () => [i1,i2,i3].every(el => (el.type === 'number' ? el.value === '' : el.value.trim() === ''));
        const onBackspaceRemove = (e) => {
          if (e.key !== 'Backspace') return;
          const tgtEmpty = e.currentTarget.type === 'number' ? e.currentTarget.value === '' : e.currentTarget.value.trim() === '';
          if (!tgtEmpty || !rowEmpty()) return;
          e.preventDefault();
          const arr = store.items.length ? [...store.items] : [emptyItem()];
          if (arr.length <= 1) { arr[0] = emptyItem(); saveItems(arr); renderProjectItems(); return; }
          arr.splice(idx, 1); saveItems(arr); renderProjectItems();
          invItemsRows.children[Math.max(0, idx - 1)]?.querySelector('input:last-of-type')?.focus();
        };
        [i1,i2,i3].forEach(inp => {
          inp.addEventListener('keydown', onEnterAdd);
          inp.addEventListener('keydown', onBackspaceRemove);
        });
      });

      // Navegación con flechas (3 columnas) respetando mover el cursor
      invItemsRows.addEventListener('keydown', (e) => {
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
        const inputs = Array.from(invItemsRows.querySelectorAll('input'));
        const current = document.activeElement;
        const idx = inputs.indexOf(current);
        if (idx === -1) return;
        const cols = 3;

        const atStart = () => (current.selectionStart ?? 0) === 0 && (current.selectionEnd ?? 0) === 0;
        const atEnd = () => { const len = current.value?.length ?? 0; return (current.selectionStart ?? len) === len && (current.selectionEnd ?? len) === len; };
        const focusCell = (el, pos='end') => { if (!el) return; el.focus(); if (typeof el.setSelectionRange === 'function') { const len = el.value?.length ?? 0; el.setSelectionRange(pos === 'start' ? 0 : len, pos === 'start' ? 0 : len); } };

        if (e.key === 'ArrowLeft')  { if (atStart())  { e.preventDefault(); focusCell(inputs[idx - 1], 'end'); } return; }
        if (e.key === 'ArrowRight') { if (atEnd())    { e.preventDefault(); focusCell(inputs[idx + 1], 'start'); } return; }
        if (e.key === 'ArrowDown')  { e.preventDefault(); focusCell(inputs[idx + cols], 'end'); return; }
        if (e.key === 'ArrowUp')    { e.preventDefault(); focusCell(inputs[idx - cols], 'end'); return; }
      }, { once: true });
    }

    // Botón: agregar fila (Inventario > Proyecto)
    const btnAddInvItem = document.getElementById('btnAddInvItem');
    btnAddInvItem?.addEventListener('click', () => {
      if (!currentProject) { alert('Abre un proyecto para agregar filas.'); return; }
      const store = ensureProject(currentProject);
      store.items ||= [];
      store.items.push(emptyItem());
      saveFolderData(folderData);
      renderProjectItems();
      const rows = document.getElementById('invItemsRows');
      rows?.lastElementChild?.querySelector('input')?.focus();
      rows?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // Abrir selector
    btnImportXlsx?.addEventListener('click', () => inputImportXlsx?.click());

    // Importar XLSX: B3..B(last) => codigo, C3..C(last) => producto
    inputImportXlsx?.addEventListener('change', async () => {
      try {
        if (!currentProject) { alert('Abre un proyecto para importar.'); inputImportXlsx.value=''; return; }
        const file = inputImportXlsx.files?.[0];
        if (!file) return;
        if (!window.XLSX) { alert('No se pudo cargar el lector de Excel.'); return; }

        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        if (!ws) { alert('No se encontró la primera hoja del Excel.'); return; }

        const startRow = 3;
        const ref = ws['!ref'] || 'A1';
        const range = XLSX.utils.decode_range(ref);
        const endRow = range.e.r + 1;

        let lastB = startRow - 1;
        let lastC = startRow - 1;
        for (let r = startRow; r <= endRow; r++) {
          const bv = (ws['B' + r]?.v ?? '').toString().trim();
          const cv = (ws['C' + r]?.v ?? '').toString().trim();
          if (bv) lastB = r;
          if (cv) lastC = r;
        }
        const lastRow = Math.max(lastB, lastC);
        if (lastRow < startRow) { alert('No se encontraron datos en columnas B/C desde fila 3.'); inputImportXlsx.value=''; return; }

        const imported = [];
        for (let r = startRow; r <= lastRow; r++) {
          const codigo = (ws['B' + r]?.v ?? '').toString().trim();
          const descripcion = (ws['C' + r]?.v ?? '').toString().trim();
          if (!codigo && !descripcion) continue;
          imported.push({ codigo, descripcion });
        }

        const store = ensureProject(currentProject);
        store.items ||= [];
        let added = 0, updated = 0;

        imported.forEach(it => {
          const codeKey = (it.codigo || '').toLowerCase();
          const idx = store.items.findIndex(x => (x.codigo || '').toLowerCase() === codeKey);
          if (idx >= 0) {
            if (it.descripcion) store.items[idx].descripcion = it.descripcion; // actualiza descripción
            updated++;
          } else {
            store.items.push({ codigo: it.codigo || '', descripcion: it.descripcion || '', existencias: '' });
            added++;
          }
        });

        saveFolderData(folderData);
        renderProjectItems();
        alert(`Importación completada: ${added} añadidos, ${updated} actualizados.`);
      } catch (err) {
        console.error(err);
        alert('Error al importar el Excel.');
      } finally {
        if (inputImportXlsx) inputImportXlsx.value = '';
      }
    });
  }

  // NUEVO: Previsualización y selección al importar XLSX en Inventario (con existencias)
  function initInventarioImportPreview() {
    if (!/inventario\.html?$/i.test(location.pathname)) return;
    if (window.__invPreviewInit) return;
    window.__invPreviewInit = true;

    // Reemplaza nodos para evitar listeners duplicados
    let btnImport = document.getElementById('btnImportXlsx');
    let fileInput = document.getElementById('importXlsx');
    if (!btnImport || !fileInput) return;
    const freshBtn = btnImport.cloneNode(true); btnImport.replaceWith(freshBtn); btnImport = freshBtn;
    const freshInput = fileInput.cloneNode(true); fileInput.replaceWith(freshInput); fileInput = freshInput;

    const modal = document.getElementById('importPreviewModal');
    const tbody = document.getElementById('importPreviewBody');
    const chkAll = document.getElementById('chkAllRows');
    const btnConfirm = document.getElementById('btnConfirmImport');
    // VARIABLES ELIMINADAS: btnRefresh, inStartRow, inColCode, inColDesc

    let ws = null;
    let range = null;

    const openModal = () => { modal?.classList.remove('hidden'); document.body.style.overflow = 'hidden'; };
    const closeModal = () => { modal?.classList.add('hidden'); document.body.style.overflow = ''; };

    modal?.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) closeModal(); });

    btnImport.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fileInput.click(); });

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      ws = wb.Sheets[sheetName];
      range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
      buildPreview();
      openModal();
    });

    const colToIdx = (col) => XLSX.utils.decode_col(String(col || 'B').trim().toUpperCase());
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const cellText = (r, c) => {
      if (!ws) return '';
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      return String((cell && (cell.w ?? cell.v)) ?? '').trim();
    };

    function buildPreview() {
      if (!ws || !tbody || !range) return;
      // VALORES FIJOS:
      const startR = Math.max((3 - 1), range.s.r); // Fila 3 (índice base 0 es 2)
      const iCode = colToIdx('B'); // Columna Código fija
      const iDesc = colToIdx('C'); // Columna Producto fija

      tbody.innerHTML = '';
      for (let r = startR; r <= range.e.r; r++) {
        const code = cellText(r, iCode);
        const desc = cellText(r, iDesc);
        if (!code && !desc) continue;

        const tr = document.createElement('tr');
        tr.dataset.code = code;
        tr.dataset.desc = desc;
        tr.innerHTML = `
          <td><input type="checkbox" class="chk-row" checked /></td>
          <td>${esc(code)}</td>
          <td>${esc(desc)}</td>
          <td>
            <input type="number" class="ex-input" min="0" step="1" inputmode="numeric" placeholder="0" value="" />
          </td>
        `;
        tbody.appendChild(tr);
      }
      if (chkAll) chkAll.checked = true;
    }

    // LISTENER ELIMINADO: btnRefresh?.addEventListener('click', buildPreview);
    chkAll?.addEventListener('change', () => {
      tbody?.querySelectorAll('.chk-row').forEach(cb => { cb.checked = chkAll.checked; });
    });

    btnConfirm?.addEventListener('click', () => {
      const rows = Array.from(tbody?.querySelectorAll('tr') || []);
      const selected = rows.filter(tr => tr.querySelector('.chk-row')?.checked);
      selected.forEach(tr => {
        const exRaw = tr.querySelector('.ex-input')?.value ?? '';
        const ex = exRaw === '' ? '0' : String(Math.max(0, Number(exRaw) || 0));
        addInvItemRow(tr.dataset.code || '', tr.dataset.desc || '', ex);
      });
      closeModal();
      fileInput.value = '';
    });

    function addInvItemRow(code, desc, ex) {
      const container = document.getElementById('invItemsRows');
      if (!container) return;
      const row = document.createElement('div');
      row.className = 'inv-items__row inv-items__grid';
      row.setAttribute('role', 'row');
      row.innerHTML = `
        <div><input type="text" placeholder="Código" value="${esc(code)}" /></div>
        <div><input type="text" placeholder="Producto" value="${esc(desc)}" /></div>
        <div><input type="number" placeholder="Existencias" inputmode="numeric" min="0" step="1" value="${esc(ex)}" /></div>
        <div class="actions"><button class="btn-remove" type="button" aria-label="Eliminar fila">✕</button></div>
      `;
      container.appendChild(row);
    }

    document.getElementById('invItemsRows')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-remove');
      if (btn) btn.closest('.inv-items__row')?.remove();
    });
  }

  // ========== Buscador Nombre Proyecto (datalist desde carpetas) ==========
  function initProyectoAutocomplete() {
    const proyectosList = document.getElementById('proyectosList');
    if (!proyectosList) return;
    const inputProyecto = document.getElementById('nombreProyecto');
    const getFolders = () => { try { return JSON.parse(localStorage.getItem('gb_folders') || '[]'); } catch { return []; } };
    const renderOptions = () => {
      proyectosList.innerHTML = '';
      getFolders().forEach(name => {
        const opt = document.createElement('option');
        opt.value = name;
        proyectosList.appendChild(opt);
      });
    };
    renderOptions();
    window.addEventListener('storage', (e) => { if (e.key === 'gb_folders') renderOptions(); });
    inputProyecto?.addEventListener('focus', () => inputProyecto.dispatchEvent(new Event('input', { bubbles: true })));
  }

  // ========== Calendario (DD/MM/YYYY) ==========
  function initDatePickers() {
    const inputs = document.querySelectorAll('input.date');
    if (!inputs.length || !window.flatpickr) return;
    const opts = { dateFormat: 'd/m/Y', allowInput: true, locale: window.flatpickr.l10ns?.es };
    inputs.forEach((inp) => window.flatpickr(inp, opts));
  }

  // ========== PDF: Solicitud de materiales ==========
  function generateSolicitudPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) { alert('No se pudo cargar jsPDF.'); return; }
    const { jsPDF } = window.jspdf;

    // 1) Leer items del formulario
    const formItems = Array.from(document.querySelectorAll('#itemsRows .items__row')).map(r => {
      const inputs = Array.from(r.querySelectorAll('input'));
      const codigo = (inputs[0]?.value || '').trim();
      const desc   = (inputs[1]?.value || '').trim();
      const cant   = parseFloat(inputs[2]?.value || '');
      return { codigo, desc, cant: Number.isNaN(cant) ? 0 : cant };
    }).filter(it => it.codigo && it.cant > 0);

    // 2) Actualizar inventario (permite negativos)
    const v = (id) => (document.getElementById(id)?.value || '').trim();
    const projectNameInput = v('nombreProyecto');

    const loadFolders = () => { try { return JSON.parse(localStorage.getItem('gb_folders') || '[]'); } catch { return []; } };
    const loadFolderData = () => { try { return JSON.parse(localStorage.getItem('gb_folder_data') || '{}'); } catch { return {}; } };
    const saveFolderData = (obj) => localStorage.setItem('gb_folder_data', JSON.stringify(obj));

    const folders = loadFolders();
    const projectKey = folders.find(f => f.toLowerCase() === projectNameInput.toLowerCase());

    if (!projectKey) {
      // Continúa con el PDF aunque no se pueda actualizar stock
      console.warn('Proyecto no encontrado en Inventario. Se genera PDF sin actualizar existencias.');
    } else if (formItems.length) {
      const data = loadFolderData();
      const store = (data[projectKey] ||= { notes: '', items: [] });

      // Agregar por código (sumar cantidades si hay duplicados)
      const req = new Map();
      formItems.forEach(it => {
        const k = it.codigo.toLowerCase();
        const prev = req.get(k) || { codigo: it.codigo, desc: it.desc, qty: 0 };
        prev.qty += it.cant;
        if (!prev.desc && it.desc) prev.desc = it.desc;
        req.set(k, prev);
      });

      req.forEach(({ codigo, desc, qty }, k) => {
        const idx = store.items.findIndex(x => (x.codigo || '').toLowerCase() === k);
        if (idx >= 0) {
          const cur = parseFloat(store.items[idx].existencias);
          const ex = Number.isNaN(cur) ? 0 : cur;
          const next = ex - qty;
          store.items[idx].existencias = next;
          if (!store.items[idx].descripcion && desc) store.items[idx].descripcion = desc;
        } else {
          store.items.push({ codigo, descripcion: desc || '', existencias: -qty });
        }
      });

      saveFolderData(data);
      // Opcional: feedback rápido en UI
      console.info('Inventario actualizado al descargar PDF.');
    }

    // 3) Generar PDF (igual que antes)
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const M = 15;
    let y = M;

    doc.setDrawColor(0,0,0);
    doc.setLineWidth(0.4);
    doc.line(M, y, pageW - M, y);
    y += 12;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text('SOLICITUD DE MATERIALES', pageW/2, y, { align: 'center' });
    y += 6; doc.line(M, y, pageW - M, y); y += 6;

    const datos = [
      ['Nombre Proyecto', projectNameInput],
      ['N° de proyecto', v('numeroProyecto')],
      ['N° de Solicitud:', v('numeroSolicitud')],
      ['Solicitado por:', v('solicitadoPor')],
      ['Fecha de Solicitud:', v('fechaSolicitud')],
      ['Fecha estimada para el uso de materiales:', v('fechaEstimadaUso')],
    ];
    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'grid',
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 2, lineColor: [0,0,0], lineWidth: 0.2 },
      body: datos, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 80 }, 1: { cellWidth: 'auto' } }
    });
    y = doc.lastAutoTable.finalY + 8;

    // Filas para PDF (Codigo, Descripción, Cantidad)
    const tableRows = formItems.map(it => [it.codigo, it.desc, String(it.cant)]);
    while (tableRows.length < 12) tableRows.push(['', '', '']);

    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'grid',
      head: [['Codigo', 'Descripción', 'Cantidad']], body: tableRows,
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 2, lineColor: [0,0,0], lineWidth: 0.3 },
      headStyles: { fillColor: [13,94,115], textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35 } }
    });
    y = doc.lastAutoTable.finalY + 20;

    if (y > pageH - 40) { doc.addPage(); y = M + 20; }
    const drawSign = (cx1, cx2, l1, l2) => {
      doc.line(cx1, y, cx2, y);
      const cx = (cx1 + cx2) / 2;
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      doc.text('Firma', cx, y + 6, { align: 'center' });
      doc.text(l1, cx, y + 12, { align: 'center' });
      if (l2) doc.text(l2, cx, y + 17, { align: 'center' });
    };
    drawSign(M + 25, M + 95, 'Solicitante de Materiales');
    drawSign(pageW - (M + 95), pageW - (M + 25), 'Recepción de Solicitud');

    const nombre = projectNameInput || 'Solicitud_Materiales';
    doc.save(`${nombre.replace(/[\\/:*?"<>|]+/g,'_')}.pdf`);
  }

  // Inicializaciones por página
  initFormularioArticulos();
  initInventario();
  initInventarioImportPreview();
  initProyectoAutocomplete();
  if (document.readyState === 'complete') initDatePickers();
  else window.addEventListener('load', initDatePickers);

  // Botón PDF
  const btnPDF = document.getElementById('btnDownloadSolicitud');
  btnPDF?.addEventListener('click', generateSolicitudPDF);
})();