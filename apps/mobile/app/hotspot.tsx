import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSavedPlace, FALLBACK_PLACE } from '../src/location';
import { C, F, FadeIn, BigBtn, Empty } from '../src/elegan';
import { TEST_LEVEL_LABEL, useTestLevel } from '../src/testLevel';
const km=(n:number)=>n.toFixed(1).replace('.',',');
import { fetchHotspots, type Hotspot } from '../src/hotspots';
import InteractiveMap from '../src/InteractiveMap';
// Titik api asli NASA FIRMS. Kosong berarti tidak ada yang terdeteksi,
// gagal muat dibedakan dari kosong.
export default function HotspotScreen(){
 const [place]=useState(()=>loadSavedPlace()??FALLBACK_PLACE);
 const [list,setList]=useState<Hotspot[]>([]);
 const [pilih,setPilih]=useState<Hotspot|null>(null);
 const [state,setState]=useState<'loading'|'ok'|'error'>('loading');
 const [retry,setRetry]=useState(0); const ujiMode=useTestLevel();
 useEffect(()=>{let live=true;setState('loading');
  fetchHotspots(place,50).then(h=>{if(live){setList(h);setPilih(h[0]??null);setState('ok');}})
  .catch(()=>{if(live)setState('error');});
  return ()=>{live=false};},[place.lat,place.lon,retry]);
 const dekat=list[0];
 const toneAsli=dekat&&dekat.distanceKm<=5?'bahaya':dekat&&dekat.distanceKm<=10?'siaga':'aman'; const tone=ujiMode??toneAsli;
 const maskot=tone==='bahaya'?require('../assets/rimba-semi3d-bahaya.png'):tone==='siaga'?require('../assets/rimba-semi3d-siaga.png'):require('../assets/rimba-semi3d-aman.png');
 return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
  <Kepala pill={place.name} judul={state==='loading'?'Mencari titik\napi…':list.length?list.length+' titik api\nterdeteksi.':'Tidak ada api\nterdeteksi.'} sub={state==='ok'?(dekat?'Terdekat '+km(dekat.distanceKm)+' km dari sini.':'Dalam 50 km sekitarmu.'):undefined} tone={tone} maskot={maskot} ujiMode={ujiMode} />
  {state==='error'?<FadeIn><View style={s.card}><Empty icon="wifi-off" title="Data belum bisa dimuat" sub="Ini bukan berarti tidak ada api. Coba lagi."/><BigBtn label="Coba lagi" icon="refresh-cw" onPress={()=>setRetry(x=>x+1)}/></View></FadeIn>
  :state==='ok'&&!list.length?<FadeIn><View style={s.card}><Empty icon="check-circle" title="Satelit belum melihat api" sub="Satelit bisa terlambat sekitar 3 jam. Melihat asap? Laporkan."/><BigBtn label="Laporkan asap atau api" icon="camera" onPress={()=>router.push('/(tabs)/report' as any)}/></View></FadeIn>
  :state==='ok'?<>
   <FadeIn delay={80}><View style={[s.card,{padding:8,overflow:'hidden'}]}>
    <InteractiveMap variant="mono3d" center={pilih??place} zoom={11} style={{height:300,borderRadius:22}} userLocation={place} onMarkerPress={(id)=>{const h=list.find(x=>String(x.id)===id); if(h)setPilih(h);}} markers={list.map(h=>({id:String(h.id),lat:h.lat,lon:h.lon,color:h.color,label:h.label}))} />
   </View></FadeIn>
   {list.map((h,i)=><FadeIn key={h.id} delay={120+i*60}><Pressable accessibilityRole="button" accessibilityLabel={'Titik api '+km(h.distanceKm)+' kilometer'} onPress={()=>setPilih(h)} style={[s.card,pilih?.id===h.id&&{borderColor:C.leaf,borderWidth:2}]}>
    <Text style={s.h2}>{km(h.distanceKm)} km dari sini</Text>
    <Text style={s.body}>Kekuatan api {km(h.frpMw)} MW{h.detectedAt?' · terdeteksi '+new Date(h.detectedAt).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}</Text>
    <Text style={s.small}>{h.distanceKm<=3?'Sangat dekat. Bergerak ke titik aman.':h.distanceKm<=10?'Cukup dekat. Bersiap dan pantau.':'Masih jauh. Tetap pantau.'}</Text>
   </Pressable></FadeIn>)}
   {pilih?<FadeIn><View style={{gap:10,paddingHorizontal:20}}>
    <BigBtn label="Bagikan koordinat titik ini" icon="share-2" onPress={()=>Share.share({message:'Titik api AlertForest: '+pilih.lat.toFixed(5)+', '+pilih.lon.toFixed(5)+' ('+km(pilih.distanceKm)+' km dari '+place.name+')'})}/>
    <BigBtn label="Panduan tindakan" icon="shield" tone="ghost" onPress={()=>router.push('/emergency' as any)}/>
   </View></FadeIn>:null}
   <Text style={[s.small,{paddingHorizontal:20}]}>Sumber NASA FIRMS, satelit VIIRS NOAA-20. Titik adalah perkiraan lokasi api, bukan batas kebakaran.</Text>
  </>:null}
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
