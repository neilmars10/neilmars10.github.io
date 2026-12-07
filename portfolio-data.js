'use strict';
// Shared by the public tree and the Excel-to-website build.
(() => {
  const key = value => value.normalize('NFKC').toLocaleLowerCase('en-US');
  function parseSkills(text) {
    const lines = text.split(/\r?\n|;/).map(value => value.trim()).filter(Boolean);
    if (!lines.length || lines.length > 24) throw new Error('Enter 1–24 skills, separated by a new line or semicolon.');
    const seen = new Set();
    return lines.map(line => {
      const parts = line.split('/').map(value => value.trim());
      if (parts.length > 4 || parts.some(value => !value || value.length > 45)) throw new Error('A skill needs 1–4 levels, with 1–45 characters per level. Use / between levels.');
      return parts;
    }).filter(parts => {
      const path = parts.map(key).join('/');
      if (seen.has(path)) return false;
      seen.add(path); return true;
    }).map(parts => parts.join(' / '));
  }
  function validate(value) {
    if (!value || value.version !== 1 || !value.profile || !Array.isArray(value.experiences)) throw new Error('Choose a supported portfolio file.');
    const {name, intro} = value.profile;
    if (typeof name !== 'string' || !name.trim() || name.length > 60) throw new Error('Your name needs 1–60 characters.');
    if (typeof intro !== 'string' || !intro.trim() || intro.length > 500) throw new Error('Your introduction needs 1–500 characters.');
    if (value.experiences.length > 300) throw new Error('Keep the portfolio to 300 experiences or fewer.');
    const ids = new Set(), paths = new Set();
    const experiences = value.experiences.map((entry, index) => {
      const fail = message => {throw new Error(`Row ${index + 1}: ${message}`);};
      if (!entry || typeof entry.id !== 'string' || !entry.id.trim() || entry.id.length > 200 || ids.has(entry.id)) fail('Each experience needs a unique ID.');
      ids.add(entry.id);
      if (typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 120) fail('Add a title with 1–120 characters.');
      if (typeof entry.organization !== 'string' || entry.organization.length > 120) fail('Organization must be 120 characters or fewer.');
      if (typeof entry.description !== 'string' || entry.description.length > 2000) fail('Description must be 2,000 characters or fewer.');
      if (typeof entry.date !== 'string' || (entry.date && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(entry.date))) fail('Use YYYY-MM for the date, or leave it blank.');
      if (!Array.isArray(entry.skills) || entry.skills.some(skill => typeof skill !== 'string')) fail('Add at least one skill.');
      let skills;
      try {skills = parseSkills(entry.skills.join('\n'));} catch (error) {fail(error.message);}
      for (const skill of skills) {
        const parts = skill.split(' / ');
        parts.forEach((_, depth) => paths.add(parts.slice(0, depth + 1).map(key).join('/')));
      }
      if (typeof entry.link !== 'string') fail('The link must be text or blank.');
      let link = '';
      if (entry.link.trim()) {
        try {const url = new URL(entry.link.trim()); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); link = url.href;}
        catch {fail('Use a full https:// or http:// link, or leave it blank.');}
      }
      return {id:entry.id, title:entry.title.trim(), organization:entry.organization.trim(), date:entry.date, description:entry.description.trim(), skills, link};
    });
    if (paths.size > 500) throw new Error('Keep the tree to 500 skills or fewer.');
    return {version:1, profile:{name:name.trim(), intro:intro.trim()}, noticeDismissed:!!value.noticeDismissed, experiences};
  }
  function serialize(value) {
    return '// Generated from portfolio.xlsx. Edit the workbook, then build the website.\nwindow.PORTFOLIO_CONTENT = ' + JSON.stringify(validate(value), null, 2) + ';\n';
  }
  function makeId() {return 'experience-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2,10));}
  globalThis.PortfolioData = Object.freeze({validate, parseSkills, serialize, makeId});
})();
