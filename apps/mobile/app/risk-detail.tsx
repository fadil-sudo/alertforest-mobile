import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSavedPlace, FALLBACK_PLACE } from '../src/location';
import { C, F, FadeIn, BigBtn, Empty } from '../src/elegan';
import { TEST_LEVEL_LABEL, useTestLevel } from '../src/testLevel';
const km=(n:number)=>n.toFixed(1).replace('.',',');
import { computeRisk, type RiskResult } from '../src/risk';
import { fetchSmokeSpread, type SmokeResult } from '../src/smoke';
// Detail risiko bahasa awam. Memuat dan gagal tidak pernah tampil 0.
export default function RiskDetail(){
 const [place]=useState(()=>loadSavedPlace()??FALLBACK_PLACE);
 const [risk,setRisk]=useState<RiskResult|null>(null);
 const [smoke,setSmoke]=useState<SmokeResult|null>(null);
 const [state,setState]=useState<'loading'|'ok'|'error'>('loading');
 const [retry,setRetry]=useState(0); const ujiMode=useTestLevel();
 useEffect(()=>{let live=true;setState('loading');
  computeRisk(place).then(r=>{if(live){setRisk(r);setState('ok');}}).catch(()=>{if(live)setState('error');});
  fetchSmokeSpread(place).then(r=>{if(live)setSmoke(r);});
  return ()=>{live=false};},[place.lat,place.lon,retry]);
 const levelAsli=risk?.level??'low'; const level=ujiMode==='bahaya'?'critical':ujiMode==='siaga'?'moderate':levelAsli;
 const tone=level==='critical'?'bahaya':level==='moderate'?'siaga':'aman';
 const maskot=tone==='bahaya'?require('../assets/rimba-semi3d-bahaya.png'):tone==='siaga'?require('../assets/rimba-semi3d-siaga.png'):require('../assets/rimba-semi3d-aman.png');
 const judul=state==='loading'?'Memeriksa\nlahanmu…':level==='critical'?'Lahan sangat\nmudah terbakar.':level==='moderate'?'Lahan mulai\nkering.':'Lahan masih\ncukup lembap.';
 return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
  <Kepala pill={place.name} judul={judul} sub={state==='ok'&&risk?'Skor risiko lahan '+risk.score+' dari 100.':undefined} tone={tone} maskot={maskot} ujiMode={ujiMode} />
  {state==='error'?<FadeIn><View style={s.card}><Empty icon="wifi-off" title="Data belum bisa dimuat" sub="Skor tidak ditampilkan daripada mengarang angka."/><BigBtn label="Coba lagi" icon="refresh-cw" onPress={()=>setRetry(x=>x+1)}/></View></FadeIn>
  :state==='ok'&&risk?<>
   <FadeIn delay={80}><View style={s.card}>
    <View style={{height:12,borderRadius:999,backgroundColor:C.mint,overflow:'hidden'}}><View style={{height:12,width:Math.min(100,Math.max(0,risk.score))+'%',borderRadius:999,backgroundColor:tone==='bahaya'?C.red:tone==='siaga'?'#D99A16':C.leaf}}/></View>
    <Text style={s.small}>Di bawah 40 aman, 40 sampai 74 waspada, 75 ke atas bahaya. Skor lahan saja, bukan tanda ada api.</Text>
    <View style={s.factRow}>
     <View style={s.fact}><MaterialCommunityIcons name="thermometer" size={22} color={C.leaf}/><Text style={s.factValue}>{Math.round(risk.tempC)}°C</Text><Text style={s.factLabel}>Suhu</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="water-percent" size={22} color={C.leaf}/><Text style={s.factValue}>{Math.round(risk.humidity)}%</Text><Text style={s.factLabel}>Kelembapan</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="weather-windy" size={22} color={C.leaf}/><Text style={s.factValue}>{Math.round(risk.windKmh)}</Text><Text style={s.factLabel}>Angin km/jam ke {risk.windDir}</Text></View>
    </View>
    <View style={s.factRow}>
     <View style={s.fact}><MaterialCommunityIcons name="fire" size={22} color={C.leaf}/><Text style={s.factValue}>{risk.nearestKm!=null?km(risk.nearestKm)+' km':'Tidak ada'}</Text><Text style={s.factLabel}>Api terdekat</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="waves" size={22} color={C.leaf}/><Text style={s.factValue}>{smoke?smoke.smokeIndex+'/100':'—'}</Text><Text style={s.factLabel}>Asap di udara</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="weather-rainy" size={22} color={C.leaf}/><Text style={s.factValue}>{km(risk.precipMm)} mm</Text><Text style={s.factLabel}>Hujan saat ini</Text></View>
    </View>
   </View></FadeIn>
   <FadeIn delay={160}><View style={s.card}><Text style={s.h2}>Kenapa begitu?</Text>
    {risk.reasons.slice(0,4).map(r=><Text key={r} style={s.body}>•  {r}</Text>)}
    {smoke?<Text style={s.body}>•  {smoke.industrialPollutionLikely?'Asap lebih mirip polusi industri daripada pembakaran lahan.':'Udara menunjukkan tanda asap pembakaran.'} Angin membawa asap ke {smoke.wind.toward}.</Text>:<Text style={s.body}>•  Data asap belum tersedia saat ini.</Text>}
    <Text style={s.small}>Sumber: {risk.source}, cuaca Open-Meteo, api NASA FIRMS. Diperbarui {new Date(risk.updatedAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}.</Text>
   </View></FadeIn>
   <FadeIn delay={240}><View style={{gap:10,paddingHorizontal:20}}>
    <BigBtn label="Panduan tindakan" icon="shield" onPress={()=>router.push('/emergency' as any)}/>
    <BigBtn label="Lihat titik api" icon="map-pin" tone="ghost" onPress={()=>router.push('/hotspot' as any)}/>
   </View></FadeIn></>:null}
 </ScrollView>;
}

function Kepala({ pill, judul, sub, tone='aman', maskot, ujiMode=null }: any) {
  const colors = tone==='bahaya' ? ['#7A1E16','#C2410C','#F4F3ED'] : tone==='siaga' ? ['#064E3B','#B7791F','#F4F3ED'] : ['#064E3B','#15803D','#BFE3CD','#F4F3ED'];
  return <LinearGradient colors={colors as any} locations={[0,0.55,0.85,1]} start={{x:0,y:0}} end={{x:0.4,y:1}} style={s.hero}>
    <View pointerEvents="none" style={{position:'absolute',left:-24,top:-24,opacity:0.12}}><MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" /></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={()=>router.back()} style={s.back}><Feather name="arrow-left" size={20} color={C.green} /></Pressable>
    <View style={s.pill}><Text style={s.pillText}>{pill}</Text></View>
    {ujiMode ? <View style={[s.ujiPill, ujiMode==='bahaya' && s.ujiPillBahaya]}><Feather name="alert-triangle" size={13} color={ujiMode==='bahaya' ? '#B42318' : '#7A4A00'} /><Text style={[s.ujiPillText, ujiMode==='bahaya' && s.ujiPillTextBahaya]}>{TEST_LEVEL_LABEL[ujiMode as 'siaga'|'bahaya']}</Text></View> : null}
    <View style={s.heroRow}><View style={{flex:1}}><Text style={s.headline}>{judul}</Text>
    {sub ? <View style={s.subPill}><Text style={s.sub}>{sub}</Text></View> : null}</View>
    {maskot ? <Image source={maskot} style={s.maskot} resizeMode="contain" accessibilityLabel="Rimba" /> : null}</View>
  </LinearGradient>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F3ED'}, content:{paddingBottom:48,gap:16},
  hero:{paddingTop:58,paddingHorizontal:20,paddingBottom:44,borderBottomLeftRadius:36,borderBottomRightRadius:36,gap:18,overflow:'hidden'},
  back:{position:'absolute',left:20,top:58,width:42,height:42,borderRadius:21,backgroundColor:'rgba(255,255,255,0.92)',alignItems:'center',justifyContent:'center',zIndex:2},
  pill:{alignSelf:'flex-end',backgroundColor:'rgba(255,255,255,0.92)',borderRadius:999,paddingHorizontal:14,paddingVertical:8},
  pillText:{fontFamily:F,fontSize:13,fontWeight:'700',color:C.ink},
  ujiPill:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#FFF3D6',borderRadius:999,paddingHorizontal:12,paddingVertical:7},
  ujiPillBahaya:{backgroundColor:'#FEE4E2'},
  ujiPillText:{fontFamily:F,fontSize:11.5,fontWeight:'800',color:'#7A4A00'},
  ujiPillTextBahaya:{color:'#B42318'},
  heroRow:{flexDirection:'row',alignItems:'flex-end',gap:4},
  headline:{fontFamily:F,fontSize:34,lineHeight:40,fontWeight:'800',color:'#fff',textShadowColor:'rgba(3,43,32,0.35)',textShadowOffset:{width:0,height:1},textShadowRadius:6},
  subPill:{alignSelf:'flex-start',marginTop:12,backgroundColor:'rgba(3,43,32,0.66)',borderRadius:999,paddingHorizontal:14,paddingVertical:8},
  sub:{fontFamily:F,fontSize:13.5,fontWeight:'600',color:'#fff'},
  maskot:{width:118,height:124},
  card:{marginHorizontal:20,backgroundColor:C.white,borderRadius:28,borderWidth:1,borderColor:C.line,padding:20,gap:10},
  h2:{fontFamily:F,fontSize:19,fontWeight:'800',color:C.ink},
  body:{fontFamily:F,fontSize:15,lineHeight:23,color:'#3C4A42'},
  small:{fontFamily:F,fontSize:13,lineHeight:19,color:C.muted},
  factRow:{flexDirection:'row',gap:10}, fact:{flex:1,alignItems:'center',gap:4},
  factValue:{fontFamily:F,fontSize:20,fontWeight:'800',color:C.ink},
  factLabel:{fontFamily:F,fontSize:12.5,color:C.muted,textAlign:'center'},
});
