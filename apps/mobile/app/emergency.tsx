import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSavedPlace, FALLBACK_PLACE } from '../src/location';
import { C, F, FadeIn, BigBtn, Empty } from '../src/elegan';
import { TEST_LEVEL_LABEL, useTestLevel } from '../src/testLevel';
const km=(n:number)=>n.toFixed(1).replace('.',',');
import { fetchAlertAssess, type AlertResult } from '../src/alert';
import { computeRisk, type RiskResult } from '../src/risk';
// Panduan tindakan: fase dari alert asli, tanpa prakiraan karangan,
// tanpa klaim verifikasi petugas.
const FASE:any={
 aman:{judul:'Tetap pantau.\nBelum perlu bergerak.',langkah:['Simpan nomor darurat 112.','Siapkan tas berisi air, masker, dan dokumen.','Laporkan asap yang kamu lihat.']},
 siaga:{judul:'Bersiaplah.\nSiapkan tasmu.',langkah:['Masukkan air, masker, obat, dan dokumen ke tas.','Pastikan HP terisi dan keluarga tahu rencana.','Jauhi lahan kering dan jangan membakar apa pun.']},
 peringatan:{judul:'Api cukup dekat.\nSiap bergerak.',langkah:['Pakai masker, tutup jendela rumah.','Pindahkan kendaraan menghadap jalan keluar.','Ikuti arahan petugas dan pantau peta api.']},
 critical:{judul:'Api mendekat.\nBergerak sekarang.',langkah:['Tinggalkan area menuju titik aman terverifikasi.','Jangan melawan arah angin dan asap.','Hubungi 112 bila terjebak atau melihat korban.']},
};
export default function Emergency(){
 const [place]=useState(()=>loadSavedPlace()??FALLBACK_PLACE);
 const [alert,setAlert]=useState<AlertResult|null>(null);
 const [risk,setRisk]=useState<RiskResult|null>(null);
 const [state,setState]=useState<'loading'|'ok'|'error'>('loading');
 const [cek,setCek]=useState<boolean[]>([false,false,false]);
 const [retry,setRetry]=useState(0); const ujiMode=useTestLevel();
 useEffect(()=>{let live=true;setState('loading');
  Promise.allSettled([fetchAlertAssess(place),computeRisk(place)]).then(([a,r])=>{if(!live)return;
   if(a.status==='fulfilled')setAlert(a.value);
   if(r.status==='fulfilled'){setRisk(r.value);setState('ok');}else setState('error');});
  return ()=>{live=false};},[place.lat,place.lon,retry]);
 const levelAsli=alert?.level??'aman'; const level=ujiMode==='bahaya'?'critical':ujiMode==='siaga'?'siaga':levelAsli; const fase=FASE[level];
 const tone=level==='critical'||level==='peringatan'?'bahaya':level==='siaga'?'siaga':'aman';
 const maskot=tone==='bahaya'?require('../assets/rimba-semi3d-bahaya.png'):tone==='siaga'?require('../assets/rimba-semi3d-siaga.png'):require('../assets/rimba-semi3d-aman.png');
 return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
  <Kepala pill={place.name} judul={state==='loading'?'Memeriksa\nsekitarmu…':fase.judul} sub={ujiMode==='bahaya'?'Mode uji: segera bergerak ke titik aman terdekat.':ujiMode==='siaga'?'Mode uji: siapkan tas dan pantau asap.':state==='ok'?(alert?.action??'Ikuti langkah di bawah ini.'):undefined} tone={tone} maskot={maskot} ujiMode={ujiMode} />
  {state==='error'?<FadeIn><View style={s.card}><Empty icon="wifi-off" title="Data belum bisa dimuat" sub="Periksa koneksimu, lalu coba lagi."/><BigBtn label="Coba lagi" icon="refresh-cw" onPress={()=>setRetry(x=>x+1)}/></View></FadeIn>
  :state==='ok'?<>
   <FadeIn delay={80}><View style={s.card}>
    <View style={s.factRow}>
     <View style={s.fact}><MaterialCommunityIcons name="fire" size={22} color={C.leaf}/><Text style={s.factValue}>{risk?.nearestKm!=null?km(risk.nearestKm)+' km':'Tidak ada'}</Text><Text style={s.factLabel}>Api terdekat</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="waves" size={22} color={C.leaf}/><Text style={s.factValue}>{alert?.smokeIndex!=null?alert.smokeIndex+'/100':'—'}</Text><Text style={s.factLabel}>Asap</Text></View>
     <View style={s.fact}><MaterialCommunityIcons name="shield-check" size={22} color={C.leaf}/><Text style={s.factValue}>{alert?alert.confidence+'/100':'—'}</Text><Text style={s.factLabel}>Keyakinan data</Text></View>
    </View>
    {alert?.reasons?.slice(0,3).map(r=><Text key={r} style={s.body}>•  {r}</Text>)}
    <Text style={s.small}>Dari satelit NASA FIRMS dan cuaca Open-Meteo. Satelit bisa terlambat sekitar 3 jam, petugas di lapangan tetap yang utama.</Text>
   </View></FadeIn>
   <FadeIn delay={160}><View style={s.card}><Text style={s.h2}>Lakukan sekarang</Text>
    {fase.langkah.map((l:string,i:number)=><Pressable key={l} accessibilityRole="checkbox" accessibilityState={{checked:cek[i]}} accessibilityLabel={l} onPress={()=>setCek(c=>c.map((v,j)=>j===i?!v:v))} style={{flexDirection:'row',gap:12,alignItems:'flex-start'}}>
     <Feather name={cek[i]?'check-circle':'circle'} size={22} color={cek[i]?C.leaf:C.muted}/><Text style={[s.body,{flex:1},cek[i]&&{textDecorationLine:'line-through',color:C.muted}]}>{l}</Text></Pressable>)}
    <Text style={s.small}>Centang hanya untukmu, belum tersimpan.</Text>
   </View></FadeIn>
   <FadeIn delay={240}><View style={{gap:10,paddingHorizontal:20}}>
    <BigBtn label="Hubungi 112" icon="phone-call" tone="red" onPress={()=>Linking.openURL('tel:112')}/>
    <BigBtn label="Lihat peta api" icon="map" tone="ghost" onPress={()=>router.push('/(tabs)/map' as any)}/>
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
