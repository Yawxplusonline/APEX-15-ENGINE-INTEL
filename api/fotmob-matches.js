module.exports = async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const date = request.query.date;
  if (typeof date !== 'string' || !/^\d{8}$/.test(date)) {
    return response.status(400).json({ error: 'A date in YYYYMMDD format is required' });
  }

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(4, 6));
  const day = Number(date.slice(6, 8));
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (parsedDate.toISOString().slice(0, 10) !== `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`) {
    return response.status(400).json({ error: 'The requested date is invalid' });
  }

  try {
    const upstream = await fetch(`https://www.fotmob.com/api/data/matches?date=${date}`, {
      headers: {
        Referer: 'https://www.fotmob.com/',
        'User-Agent': 'Mozilla/5.0',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      console.error(`FotMob returned HTTP ${upstream.status} for ${date}`);
      return response.status(502).json({ error: 'FotMob is unavailable' });
    }

    const data = await upstream.json();
    if (!Array.isArray(data.leagues)) {
      console.error(`FotMob returned an invalid matches payload for ${date}`);
      return response.status(502).json({ error: 'FotMob returned invalid match data' });
    }

    response.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
    return response.status(200).json(data);
  } catch (error) {
    console.error(`Could not fetch FotMob matches for ${date}:`, error);
    return response.status(502).json({ error: 'Could not fetch FotMob matches' });
  }
};
