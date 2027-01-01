const { resolveTripMunicipality, isOverseasTrip } = require("./model");
const { valid, straightKm, routeFor } = require("./route");

// StatGarten SGIS 시군구 경계, EPSG:5179 → 위경도, 약 400m 단순화.
// 검색 우선순위용 근삿값이며 여행 데이터에는 저장하지 않는다.
const boundaries = require("./searchAreas.json");
const areaNames = new Set(["전북", "전남", "경북", "경남", "충북", "충남", "강원", "경기", "제주",
  "전라북도", "전북특별자치도", "전라남도", "경상북도", "경상남도", "충청남도", "충청북도"]);
for (const key of Object.keys(boundaries)) {
  const city = key.split(":")[1];
  areaNames.add(city.replace(/(시|군)$/, ""));
}

function areaAt([lat, lng]) {
  for (const key of Object.keys(boundaries)) {
    let inside = false;
    for (const ring of boundaries[key]) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const y = ring[i], prevY = ring[j];
        if ((y > lat) !== (prevY > lat) &&
            lng < ring[i + 1] + (ring[j + 1] - ring[i + 1]) * (lat - y) / (prevY - y)) inside = !inside;
      }
    }
    if (inside) return key.split(":");
  }
  return [];
}

function areaLabel(province, city) {
  if (city === "광주시" || city === "고성군") return province + " " + city;
  if (city === "군위군") return "군위";
  if (city === "제주시") return city;
  return (city || province || "").replace(/(시|군)$/, "");
}

function searchContext(trip, day, viewport) {
  if (!trip) return {};
  const mapReady = valid(viewport?.center) && (viewport.zoom >= 10 || (viewport.moved && viewport.zoom >= 8));
  if (isOverseasTrip(trip)) {
    if (mapReady) {
      const radius = Math.max(1000, Math.min(50000, Math.round(5000 * 2 ** (13 - viewport.zoom))));
      return { label: "지도 중심", center: viewport.center, radius };
    }
    if (viewport?.moved) return { global: true };
    const center = trip.days?.[day] && routeFor(trip, day)[0]?.p;
    return center ? { label: "이날 일정", center, radius: 15000 } : { label: "여행지" };
  }
  if (mapReady) {
    const [province, city] = areaAt(viewport.center);
    return { area: areaLabel(province, city), center: viewport.center };
  }
  if (viewport?.moved) return {};
  const center = trip.days?.[day] && routeFor(trip, day)[0]?.p;
  const [province, city] = center ? areaAt(center) : [];
  const fallback = trip.province === "기타" ? "" : trip.province;
  return { area: areaLabel(province || fallback, city || resolveTripMunicipality(trip)), center };
}

function explicitArea(text) {
  return text.split(/\s+/).some(word => {
    for (const name of areaNames) {
      if (word.startsWith(name) && !(name === "고양" && word.startsWith("고양이"))) return true;
    }
    return /^[가-힣]{1,4}구$/.test(word) && !/^(입구|출구|친구|가구|야구|축구|농구|당구|배구|문구)$/.test(word);
  });
}

function localQuery(text, area) {
  if (!area || explicitArea(text)) return text;
  const combined = area + " " + text;
  return combined.length <= 100 ? combined : text;
}

// 같은 거리권 안에서는 검색 제공자가 정한 순서를 유지한다.
function nearFirst(items, center, query) {
  if (!valid(center) || !query.trim() || explicitArea(query)) return items;
  const band = place => {
    if (!valid(place.position)) return 3;
    const km = straightKm(center, place.position);
    return km < 3 ? 0 : km < 15 ? 1 : km < 45 ? 2 : 3;
  };
  return items.map(item => ({ item, rank: band(item) }))
    .sort((a,b) => a.rank - b.rank).map(entry => entry.item);
}

module.exports = { searchContext, localQuery, nearFirst };
