const headingPattern = /^(?:\d+\s+|[•●▪◦*]\s*)?(?:bolilla|unidad)\s*(?:(?:n(?:[úu]m(?:ero)?|ro)?\.?\s*[.°ºo]?|#)\s*)?(\d+[°º]?|[IVXLCDM]+)(?=$|[\s.:)–—-])/iu;
const listMarker = /^(?:[-–—•●▪◦*]|\(?\d{1,2}[.)]|\(?[a-z]\)|[a-z]\.)(?:\s+|$)/iu;
const inlineNumbers = /\s+(?=\(?\d{1,2}[.)]\s+(?!\d))/u;

function splitTopics(line) {
  const parts = line.split(/\s*[;•●▪◦]\s*/u);

  return parts.flatMap((part) => {
    const numbered = /^\(?1[.)]\s+/u.test(part) && /\s+\(?2[.)]\s+/u.test(part);
    return numbered ? part.split(inlineNumbers) : [part];
  }).map((part) => part.replace(listMarker, '').trim()).filter(Boolean);
}

export function parseTemario(text) {
  const bolillas = [];
  let current;

  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.replace(/\s+/gu, ' ').trim();
    if (!line || /^(?:(?:p[áa]g(?:ina)?\.?\s+)?\d+(?:\s*(?:de|\/)\s*\d+)?|[-–—_]{2,})$/iu.test(line)) continue;

    const heading = line.match(headingPattern);
    if (heading) {
      current = {
        id: heading[1].replace(/[°º]$/u, '').toUpperCase(),
        inline: line.slice(heading[0].length).replace(/^[\s.:)–—-]+/u, ''),
        lines: [],
      };
      bolillas.push(current);
      continue;
    }

    if (!current) continue;
    const content = line.replace(/^temas?\s*:\s*/iu, '');
    if (content && !/^temas?$/iu.test(content)) current.lines.push(content);
  }

  const byId = new Map();
  for (const { id, inline, lines } of bolillas) {
    const content = [];
    const inlineTopics = splitTopics(inline.replace(/^temas?\s*:\s*/iu, ''));

    if (!lines.length || inlineTopics.length > 1 || /^temas?\s*:/iu.test(inline) || listMarker.test(inline)) {
      content.push(...inlineTopics);
    }

    let listStarted = false;
    let canContinue = false;
    for (const line of lines) {
      const marked = listMarker.test(line);
      const parts = splitTopics(line);
      if (listStarted && canContinue && !marked && parts.length === 1) {
        content[content.length - 1] += ` ${parts[0]}`;
      } else {
        content.push(...parts);
      }
      listStarted ||= marked;
      canContinue = parts.length > 0;
    }

    if (content.length) {
      const topics = byId.get(id) ?? new Set();
      for (const topic of content) topics.add(topic);
      byId.set(id, topics);
    }
  }

  return Array.from(byId, ([id, topics]) => ({ id, topics: [...topics] }));
}

export function drawTopic(bolillas) {
  const bolilla = bolillas[Math.floor(Math.random() * bolillas.length)];
  const topic = bolilla.topics[Math.floor(Math.random() * bolilla.topics.length)];
  return { id: bolilla.id, topic };
}

export const example = [
  { id: '1', topics: ['Causas de la Revolución de Mayo', 'La Primera Junta', 'La Asamblea del Año XIII'] },
  { id: '2', topics: ['El Congreso de Tucumán', 'La Declaración de la Independencia', 'El Cruce de los Andes'] },
  { id: '3', topics: ['La Constitución de 1853', 'La organización nacional', 'El federalismo argentino'] },
];
