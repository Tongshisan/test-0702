const GOOGLE_API_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY");

Deno.serve(async (req) => {
  if (!GOOGLE_API_KEY) {
    return new Response(
      JSON.stringify({ error: "Server configuration error: API key not set" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { lat, lon } = body;
  if (typeof lat !== "number" || typeof lon !== "number") {
    return new Response(
      JSON.stringify({ error: "lat and lon are required numbers" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${GOOGLE_API_KEY}&language=en`;

  const res = await fetch(url);
  const data = await res.json();

  if (data.status !== "OK" || !data.results?.length) {
    console.error("Geocoding error:", data.status, data.error_message);
    return new Response(
      JSON.stringify({ error: data.status ?? "No results", message: data.error_message }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  const result = data.results[0];
  const components = result.address_components ?? [];

  const getComponent = (types: string[]) =>
    components.find((c: any) => types.some((t) => c.types?.includes(t)))?.long_name;

  const getShortComponent = (types: string[]) =>
    components.find((c: any) => types.some((t) => c.types?.includes(t)))?.short_name;

  const place = {
    name: result.formatted_address,
    placeName:
      getComponent(["locality", "sublocality", "neighborhood", "postal_town"]) ??
      getComponent(["administrative_area_level_2"]),
    city: getComponent(["locality", "postal_town"]),
    state: getComponent(["administrative_area_level_1"]),
    country: getComponent(["country"]),
    countryCode: getShortComponent(["country"]),
    postcode: getComponent(["postal_code"]),
    lat,
    lon,
  };

  return new Response(
    JSON.stringify({ result: place }),
    { headers: { "Content-Type": "application/json" } }
  );
});
