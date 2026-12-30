import React, { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import { theme, TossPressable, Field, AppIcon } from "./ui";
const { regions, popular, destinations, japanDestination, matchesJapan } = require("./japan");

export default function JapanPicker({ value, onSelect, stats, initiallyOpen = false }) {
  const selected = japanDestination({ province: "일본", municipality: value });
  const [open, setOpen] = useState(initiallyOpen);
  const [region, setRegion] = useState(selected?.region || "");
  const [prefecture, setPrefecture] = useState("");
  const [query, setQuery] = useState("");
  const searching = !!query.trim();
  const recorded = stats && !open ? destinations.filter(d => stats["일본:" + d.city]) : [];
  const choose = city => {
    setQuery("");
    setOpen(false);
    onSelect(city);
  };
  const results = searching ? destinations.filter(d => matchesJapan(d, query))
    : region ? destinations.filter(d => d.region === region && (!prefecture || d.prefecture === prefecture))
    : popular.map(city => japanDestination({ province: "일본", municipality: city }));
  const title = selected ? selected.prefecture + " · " + selected.city : stats ? "일본 전체" : "일본 여행지 선택";
  return <View style={{gap:8}}>
    <TossPressable accessibilityLabel={title} accessibilityState={{expanded:open}}
      onPress={() => { setOpen(!open); setQuery(""); setRegion(selected?.region || ""); setPrefecture(""); }}
      style={{flexDirection:"row",alignItems:"center",minHeight:46,paddingHorizontal:12,borderRadius:12,backgroundColor:theme.greenSoft}}>
      <Text style={{flex:1,fontSize:15,fontWeight:"700",color:theme.greenDark}}>{title}</Text>
      <AppIcon name={open ? "chevron-up" : "chevron-down"} size={17} color={theme.greenDark}/>
    </TossPressable>
    {recorded.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>
      {["", ...recorded.map(d => d.city)].map(city => {
        const active = city === (value || "");
        return <TossPressable key={city || "all"} accessibilityState={{selected:active}}
          onPress={() => choose(city)} style={{paddingHorizontal:12,minHeight:40,justifyContent:"center",borderRadius:12,backgroundColor:active?theme.greenDark:theme.surface}}>
          <Text style={{fontSize:13,fontWeight:"700",color:active?"white":theme.ink}}>
            {city || "전체"}{stats["일본:" + city]?.visited ? " ✓" : ""}
          </Text>
        </TossPressable>;
      })}
    </ScrollView>}
    {open && <View style={{gap:8,padding:10,borderWidth:1,borderRadius:14,borderColor:theme.line,backgroundColor:theme.surface}}>
      <Field icon="search" accessibilityLabel="일본 여행지 검색" value={query} onChangeText={setQuery}
        placeholder="도시, 도도부현 검색" autoCorrect={false} onClear={() => setQuery("")} clearLabel="검색어 지우기"/>
      {!searching && <View style={{flexDirection:"row",flexWrap:"wrap",gap:5}}>
        {["", ...Object.keys(regions)].map(key => <TossPressable key={key || "popular"}
          accessibilityState={{selected:region===key}} onPress={() => {setRegion(key); setPrefecture("");}}
          style={{paddingHorizontal:10,minHeight:40,justifyContent:"center",borderRadius:12,backgroundColor:key===region?theme.greenDark:theme.inputBg}}>
          <Text style={{fontWeight:"700",fontSize:13,color:key===region?"white":theme.ink}}>{key || "인기"}</Text>
        </TossPressable>)}
      </View>}
      {!searching && region && Object.keys(regions[region]).length > 1 && (
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:4,borderTopWidth:1,borderColor:theme.line,paddingTop:8}}>
          {Object.keys(regions[region]).map(key => <TossPressable key={key}
            accessibilityState={{selected:prefecture===key}} onPress={() => setPrefecture(prefecture===key?"":key)}
            style={{paddingHorizontal:8,minHeight:40,justifyContent:"center",borderRadius:10,backgroundColor:prefecture===key?theme.greenSoft:theme.surface}}>
            <Text style={{fontSize:13,fontWeight:"700",color:theme.greenDark}}>{key}</Text>
          </TossPressable>)}
        </View>
      )}
      <ScrollView key={searching?query:region+prefecture} style={{maxHeight:46 * popular.length}} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {results.map(({city,prefecture}, i) => {
          const record = stats?.["일본:" + city];
          return <TossPressable key={city} accessibilityLabel={prefecture+" "+city} accessibilityState={{selected:value===city}}
            onPress={() => choose(city)} hoverBg={theme.greenSoft}
            style={{flexDirection:"row",alignItems:"center",minHeight:46,paddingHorizontal:6,gap:6,borderTopWidth:i?1:0,borderColor:theme.line,backgroundColor:value===city?theme.greenSoft:theme.surface}}>
            <Text style={{flex:1,fontWeight:"700",fontSize:15,color:theme.ink}}>{city}</Text>
            <Text style={{fontSize:12,color:theme.inkSub}}>{prefecture}</Text>
            {record && <Text style={{fontSize:12,color:theme.greenDark}}>{record.visited?"방문":"예정"}</Text>}
            {value===city && <AppIcon name="check" size={16} color={theme.greenDark}/>}
          </TossPressable>;
        })}
        {!results.length && <Text style={{padding:12,color:theme.inkSub}}>검색 결과가 없어요.</Text>}
      </ScrollView>
      <TossPressable onPress={() => choose("")} style={{minHeight:44,justifyContent:"center",alignItems:"center",borderTopWidth:1,borderColor:theme.line}}>
        <Text style={{fontSize:14,fontWeight:"700",color:theme.greenDark}}>{stats?"일본 전체 보기":"여행 이름 직접 입력"}</Text>
      </TossPressable>
    </View>}
  </View>;
}
