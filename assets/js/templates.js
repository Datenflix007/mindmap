// Mindmap-Vorlagen: eingebaute Vorlagen sowie Prüfung und Umwandlung
// importierter JSON-Vorgaben. Bewusst ohne DOM, damit auch mit Node testbar.
window.MMTemplates = (() => {
  const FORMAT = 'mindmap-template';
  const ROOT_POSITIONS = ['left','right','top','bottom','center'];
  const ORIENTATIONS = ['horizontal','vertical'];
  const FLAGS = ['participants_can_export','participants_see_all_groups','participants_can_change_group','participants_can_edit','participants_can_delete'];
  const MAX_BRANCHES = 40, MAX_ITEMS = 300;

  const BUILTIN = {
    blank: { label: 'Leere Mindmap', title: '', branches: ['Thema 1','Thema 2','Thema 3'] },
    jenacraft: { label: 'JenaCraft · Must Haves / No Gos', title: 'Must haves und No Gos JenaCraft', branches: ['Must Haves','No Gos','Anmerkung','Gern besuchte Orte'] }
  };

  const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
  // Zeichen wie PostgreSQL zählen (Codepoints), nicht UTF-16-Einheiten.
  const fits = (value, max) => typeof value === 'string' && !!value.trim() && [...value.trim()].length <= max;

  // Liefert { errors, template }. rulesAreValid prüft die Begriffsliste.
  function parse(value, rulesAreValid) {
    const errors = [];
    if (!isObject(value) || value.format !== FORMAT || value.version !== 1) {
      return { errors: [`Keine Vorlagendatei: erwartet werden "format": "${FORMAT}" und "version": 1.`], template: null };
    }
    if (!fits(value.title, 120)) errors.push('Der Titel fehlt oder ist länger als 120 Zeichen.');

    let itemCount = 0;
    const parseItems = (list, where, depth) => {
      if (list === undefined) return [];
      if (!Array.isArray(list)) { errors.push(`${where}: "items" muss eine Liste sein.`); return []; }
      return list.map(raw => {
        const item = typeof raw === 'string' ? { text: raw } : raw;
        if (!isObject(item) || !fits(item.text, 240)) { errors.push(`${where}: Ein Eintrag fehlt oder ist länger als 240 Zeichen.`); return null; }
        if (++itemCount > MAX_ITEMS || depth > 6) { errors.push(`Höchstens ${MAX_ITEMS} Einträge in 6 Ebenen sind möglich.`); return null; }
        return { text: item.text.trim(), items: parseItems(item.items, where, depth + 1) };
      }).filter(Boolean);
    };

    let branches = [];
    if (!Array.isArray(value.branches) || !value.branches.length || value.branches.length > MAX_BRANCHES) {
      errors.push(`"branches" muss 1 bis ${MAX_BRANCHES} Äste enthalten.`);
    } else {
      branches = value.branches.map((raw, index) => {
        const branch = typeof raw === 'string' ? { title: raw } : raw, where = `Ast ${index + 1}`;
        if (!isObject(branch) || !fits(branch.title, 80)) { errors.push(`${where}: Titel fehlt oder ist länger als 80 Zeichen.`); return null; }
        if (branch.color !== undefined && !/^#[0-9a-f]{6}$/i.test(branch.color)) errors.push(`${where}: "color" muss das Format #rrggbb haben.`);
        return { title: branch.title.trim(), color: branch.color?.toLowerCase?.() || null, items: parseItems(branch.items, where, 1) };
      }).filter(Boolean);
    }

    const settings = value.settings === undefined ? {} : value.settings;
    if (!isObject(settings)) errors.push('"settings" muss ein Objekt sein.');
    else {
      if (settings.root_position !== undefined && !ROOT_POSITIONS.includes(settings.root_position)) errors.push(`"root_position" muss ${ROOT_POSITIONS.join(', ')} sein.`);
      if (settings.root_orientation !== undefined && !ORIENTATIONS.includes(settings.root_orientation)) errors.push(`"root_orientation" muss ${ORIENTATIONS.join(' oder ')} sein.`);
      FLAGS.forEach(key => { if (settings[key] !== undefined && typeof settings[key] !== 'boolean') errors.push(`"${key}" muss true oder false sein.`); });
      if (settings.normalization_rules !== undefined && !rulesAreValid(settings.normalization_rules)) errors.push('Die Begriffsliste ("normalization_rules") ist ungültig.');
    }

    if (errors.length) return { errors: [...new Set(errors)], template: null };
    return { errors, template: { title: value.title.trim(), branches, settings: { ...settings } } };
  }

  // Braucht die Vorgabe mehr als Titel und Astnamen?
  const hasExtras = (branches, settings) => Object.keys(settings).length > 0 || branches.some(branch => branch.color || branch.items.length);

  // Baut aus einer Vorgabe das Format, das restore_session_from_backup versteht.
  // So entsteht die Session samt Farben und Einträgen in einem einzigen Schritt.
  // Der Formatname 'jenacraft-mindmap' ist eine technische Kennung aus dem
  // SQL-Schema und bleibt für bestehende Datenbanken und Backups erhalten.
  function toBackup(title, branches, settings) {
    const nodes = [];
    const addItems = (items, branchId, parentId) => items.forEach(item => {
      const id = `n${nodes.length}`;
      nodes.push({ legacy_id: id, legacy_parent_id: parentId, branch_legacy_id: branchId, group_no: 0, text: item.text });
      addItems(item.items, branchId, id);
    });
    const list = branches.map((branch, index) => {
      addItems(branch.items, `b${index}`, null);
      return { legacy_id: `b${index}`, title: branch.title, sort_order: index, color: branch.color || '#eef8c9' };
    });
    return {
      format: 'jenacraft-mindmap', version: 1,
      mindmap: { title, template_key: 'custom', root_position: settings.root_position || 'left', root_orientation: settings.root_orientation || 'horizontal' },
      settings: {
        participants_can_export: !!settings.participants_can_export,
        participants_see_all_groups: !!settings.participants_see_all_groups,
        participants_can_change_group: settings.participants_can_change_group !== false,
        participants_can_edit: settings.participants_can_edit !== false,
        participants_can_delete: settings.participants_can_delete !== false,
        normalization_rules: settings.normalization_rules || []
      },
      branches: list, nodes
    };
  }

  return { BUILTIN, parse, hasExtras, toBackup };
})();
