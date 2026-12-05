package ru.synqr.app

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import androidx.navigation.compose.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext\nimport kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val Blue = Color(0xFF155EEF)
private val Teal = Color(0xFF12B8A6)
private val Ink = Color(0xFF101828)
private val Muted = Color(0xFF667085)
private val Canvas = Color(0xFFF5F8FF)
private val Navy = Color(0xFF020B2B)

data class SynqrUser(val id:String,val email:String,val token:String,val refresh:String,val name:String,val role:String)
data class Biz(val id:String,val slug:String,val name:String,val category:String,val city:String,val address:String,val description:String,val image:String)
data class Service(val id:String,val businessId:String,val name:String,val price:Int,val duration:Int,val description:String)

private object Api {
    private const val base = BuildConfig.SUPABASE_URL
    private const val key = BuildConfig.SUPABASE_ANON_KEY
    private fun connection(path:String, method:String, token:String?=null, body:String?=null): HttpURLConnection {
        val c=URL(base+path).openConnection() as HttpURLConnection
        c.requestMethod=method; c.connectTimeout=15000; c.readTimeout=20000
        c.setRequestProperty("apikey",key); c.setRequestProperty("Accept","application/json")
        c.setRequestProperty("Authorization","Bearer ${token ?: key}")
        if(body!=null){c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Prefer","return=representation")}
        if(body!=null)c.outputStream.use{it.write(body.toByteArray(Charsets.UTF_8))}
        return c
    }
    private suspend fun request(path:String,method:String="GET",token:String?=null,body:JSONObject?=null):String=withContext(Dispatchers.IO){
        val c=connection(path,method,token,body?.toString())
        val code=c.responseCode
        val stream=if(code in 200..299)c.inputStream else c.errorStream
        val text=stream?.bufferedReader()?.use{it.readText()} ?: ""
        c.disconnect()
        if(code !in 200..299) throw IllegalStateException(JSONObject(text.ifBlank{"{}"}).optString("message","Ошибка сервера ($code)"))
        text
    }
    suspend fun login(email:String,password:String):SynqrUser {
        val j=JSONObject(request("/auth/v1/token?grant_type=password","POST",body=JSONObject().put("email",email).put("password",password)))
        val u=j.getJSONObject("user")
        val profile=profile(j.getString("access_token"),u.getString("id"))
        return SynqrUser(u.getString("id"),u.optString("email"),j.getString("access_token"),j.optString("refresh_token"),profile.first.ifBlank{u.optJSONObject("user_metadata")?.optString("name")?:email},profile.second)
    }
    suspend fun signup(email:String,password:String,name:String):SynqrUser? {
        val j=JSONObject(request("/auth/v1/signup","POST",body=JSONObject().put("email",email).put("password",password).put("data",JSONObject().put("name",name))))
        if(!j.has("access_token")) return null
        val u=j.getJSONObject("user")
        val p=profile(j.getString("access_token"),u.getString("id"))
        return SynqrUser(u.getString("id"),u.optString("email"),j.getString("access_token"),j.optString("refresh_token"),p.first.ifBlank{name},p.second)
    }
    suspend fun profile(token:String,id:String):Pair<String,String>{
        val a=JSONArray(request("/rest/v1/profiles?select=full_name,role&id=eq.${enc(id)}&limit=1",token=token))
        val p=if(a.length()>0)a.getJSONObject(0) else JSONObject()
        return p.optString("full_name") to p.optString("role","CLIENT")
    }
    suspend fun businesses(query:String=""):List<Biz>{
        val filter=if(query.isBlank())"" else "&or=(name.ilike.*${enc(query)}*,city.ilike.*${enc(query)}*,description.ilike.*${enc(query)}*)"
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,status,business_categories(name)&status=eq.approved&order=created_at.desc$filter"))
        return (0 until a.length()).map{val x=a.getJSONObject(it);val cat=x.optJSONObject("business_categories")?.optString("name")?:"";Biz(x.getString("id"),x.optString("slug"),x.optString("name"),cat,x.optString("city"),x.optString("address"),x.optString("description"),x.optString("image_url"))}
    }
    suspend fun services(bid:String):List<Service>{
        val a=JSONArray(request("/rest/v1/services?select=id,business_id,name,price_rub,duration_min,description&business_id=eq.${enc(bid)}&is_active=eq.true&order=name"))
        return (0 until a.length()).map{val x=a.getJSONObject(it);Service(x.getString("id"),x.getString("business_id"),x.getString("name"),x.optInt("price_rub"),x.optInt("duration_min"),x.optString("description"))}
    }
    suspend fun bookings(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/bookings?select=id,starts_at,status,svc_name,price_rub,duration_min,client_name,client_id,businesses(name)&client_id=eq.${enc(user.id)}&order=starts_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun createBooking(user:SynqrUser,b:Biz,s:Service,date:String,time:String,clientName:String,phone:String){
        val iso=SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX",Locale.US).parse("${date}T${time}:00+03:00")!!
        val end=Date(iso.time+s.duration*60000L)
        val f=SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX",Locale.US)
        val body=JSONObject().put("business_id",b.id).put("service_id",s.id).put("client_id",user.id).put("starts_at",f.format(iso)).put("ends_at",f.format(end)).put("status","pending").put("svc_name",s.name).put("price_rub",s.price).put("duration_min",s.duration).put("client_name",clientName).put("client_phone",phone)
        request("/rest/v1/bookings","POST",user.token,body)
    }
    suspend fun myBusinesses(user:SynqrUser):List<Biz>{
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,status,business_categories(name)&owner_id=eq.${enc(user.id)}&order=created_at.desc",token=user.token))
        return (0 until a.length()).map{val x=a.getJSONObject(it);Biz(x.getString("id"),x.optString("slug"),x.optString("name"),x.optJSONObject("business_categories")?.optString("name")?:"",x.optString("city"),x.optString("address"),x.optString("description"),x.optString("image_url"))}
    }
    private fun enc(s:String)=URLEncoder.encode(s,"UTF-8")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState)
        window.statusBarColor=android.graphics.Color.rgb(2,11,43)
        setContent { SynqrApp(this) }
    }
}

@Composable private fun SynqrApp(context:Context){
    val prefs=context.getSharedPreferences("synqr",Context.MODE_PRIVATE)
    var user by remember { mutableStateOf<SynqrUser?>(null) }
    var ready by remember { mutableStateOf(false) }
    LaunchedEffect(Unit){
        val id=prefs.getString("id",null);val token=prefs.getString("token",null)
        if(id!=null&&token!=null){runCatching{val p=Api.profile(token,id);user=SynqrUser(id,prefs.getString("email","")?: "",token,prefs.getString("refresh","")?:"",p.first,p.second)}}
        ready=true
    }
    val nav= rememberNavController()
    MaterialTheme(colorScheme=lightColorScheme(primary=Blue,secondary=Teal,background=Canvas,surface=Color.White)){
        if(!ready){StartupSplash()}
        else Scaffold(containerColor=Canvas,bottomBar={
            NavigationBar(containerColor=Color.White){
                val current=nav.currentBackStackEntryAsState().value?.destination?.route
                listOf(Triple("home","Главная",Icons.Default.Home),Triple("catalog","Каталог",Icons.Default.Storefront),Triple("bookings","Записи",Icons.Default.CalendarMonth),Triple("profile","Профиль",Icons.Default.Person)).forEach{(route,label,icon)->
                    NavigationBarItem(selected=current==route,onClick={nav.navigate(route){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(icon,null)},label={Text(label,fontSize=10.sp)})
                }
            }
        }){pad->
            NavHost(nav,"home",Modifier.padding(pad)){
                composable("home"){HomeScreen(nav)}
                composable("catalog"){CatalogScreen(nav)}
                composable("search"){SearchScreen(nav)}
                composable("business/{id}"){entry->BusinessScreen(entry.arguments?.getString("id")?:"",user,nav)}\n                composable("booking/{businessId}/{serviceId}"){entry->BookingScreen(entry.arguments?.getString("businessId")?:"",entry.arguments?.getString("serviceId")?:"",user,nav)}
                composable("bookings"){BookingsScreen(user,nav)}
                composable("profile"){ProfileScreen(user,nav)}
                composable("auth"){AuthScreen(context,{u->user=u;if(u!=null){prefs.edit().putString("id",u.id).putString("email",u.email).putString("token",u.token).putString("refresh",u.refresh).apply()}else prefs.edit().clear().apply();nav.popBackStack()})}
                composable("business"){BusinessCabinetScreen(user,nav)}
                composable("notifications"){InfoScreen("Уведомления","События по вашим записям появятся здесь после входа в аккаунт.")}
            }
        }
    }
}

@Composable private fun StartupSplash(){
    var phase by remember{mutableIntStateOf(0)}
    val scan= remember{Animatable(0f)}
    val reveal= remember{Animatable(0f)}
    LaunchedEffect(Unit){
        scan.animateTo(1f,tween(950,easing=LinearEasing))
        phase=1
        delay(120)
        reveal.animateTo(1f,tween(850,easing=FastOutSlowInEasing))
        phase=2
    }
    Box(Modifier.fillMaxSize().background(Navy),contentAlignment=Alignment.Center){
        Column(horizontalAlignment=Alignment.CenterHorizontally){
            Box(Modifier.size(176.dp),contentAlignment=Alignment.Center){
                if(phase==0){
                    Canvas(Modifier.fillMaxSize().padding(12.dp)){
                        val n=21;val cell=size.width/n
                        for(r in 0 until n)for(col in 0 until n){
                            val finder=(r<7&&col<7)||(r<7&&col>=n-7)||(r>=n-7&&col<7)
                            val on=if(finder){val rr=if(r>=n-7)r-(n-7) else r;val cc=if(col>=n-7)col-(n-7) else col;(rr==0||rr==6||cc==0||cc==6)||(rr in 2..4&&cc in 2..4)}else ((r*13+col*7+r*col)%11<5)
                            if(on)drawRoundRect(Color(0xFF42BDFE),Offset(col*cell,r*cell),androidx.compose.ui.geometry.Size(cell*.82f,cell*.82f),androidx.compose.ui.geometry.CornerRadius(cell*.12f))
                        }
                        val y=size.height*scan.value
                        drawLine(Color.Cyan,Offset(0f,y),Offset(size.width,y),strokeWidth=4.dp.toPx())
                        drawLine(Color.Cyan.copy(alpha=.22f),Offset(0f,y-18.dp.toPx()),Offset(size.width,y-18.dp.toPx()),strokeWidth=14.dp.toPx())
                    }
                }else{
                    LogoMark(150)
                }
            }
            Spacer(Modifier.height(24.dp))
            Text("SYNQR",fontSize=34.sp,fontWeight=FontWeight.Black,letterSpacing=3.sp,color=Color.White)
            Spacer(Modifier.height(8.dp))
            Box(Modifier.width(186.dp).height(3.dp).clip(RoundedCornerShape(5.dp)).background(Color.White.copy(.12f))){
                Box(Modifier.fillMaxHeight().fillMaxWidth(reveal.value).background(Brush.horizontalGradient(listOf(Blue,Color.Cyan))))
            }
            Spacer(Modifier.height(14.dp))
            Text("ВОЗМОЖНОСТИ",fontSize=11.sp,letterSpacing=5.sp,color=Color.White.copy(alpha=.78f))
        }
    }
}
\n@Composable private fun Page(content:@Composable ColumnScope.()->Unit){Column(Modifier.fillMaxSize().background(Canvas).verticalScroll(rememberScrollState()).padding(horizontal=18.dp,vertical=16.dp),content=content)}
@Composable private fun LogoMark(size:Int){Canvas(Modifier.size(size.dp)){val sx=this.size.width/512f;val sy=this.size.height/512f
    drawRoundRect(Navy,topLeft=Offset(7*sx,7*sy),size=androidx.compose.ui.geometry.Size(498*sx,498*sy),cornerRadius=androidx.compose.ui.geometry.CornerRadius(112*sx))\n    drawRoundRect(brush=Brush.linearGradient(listOf(Blue,Color(0xFF12D6D0))),topLeft=Offset(7*sx,7*sy),size=androidx.compose.ui.geometry.Size(498*sx,498*sy),cornerRadius=androidx.compose.ui.geometry.CornerRadius(112*sx),style=Stroke(5*sx))
    val frame=Brush.linearGradient(listOf(Blue,Color(0xFF12D6D0)))
    val p=Path().apply{moveTo(174*sx,139*sy);lineTo(144*sx,139*sy);quadraticTo(120*sx,139*sy,120*sx,163*sy);lineTo(120*sx,193*sy);moveTo(338*sx,139*sy);lineTo(368*sx,139*sy);quadraticTo(392*sx,139*sy,392*sx,163*sy);lineTo(392*sx,193*sy);moveTo(120*sx,319*sy);lineTo(120*sx,349*sy);quadraticTo(120*sx,373*sy,144*sx,373*sy);lineTo(174*sx,373*sy);moveTo(392*sx,319*sy);lineTo(392*sx,349*sy);quadraticTo(392*sx,373*sy,368*sx,373*sy);lineTo(338*sx,373*sy)}
    drawPath(p,frame,style=Stroke(17*sx,cap=StrokeCap.Round,join=PathJoin.Round))
    val mark=Path().apply{moveTo(350*sx,143*sy);lineTo(239*sx,143*sy);cubicTo(191*sx,143*sy,161*sx,170*sy,161*sx,208*sy);cubicTo(161*sx,247*sy,195*sx,262*sy,250*sx,275*sy);lineTo(305*sx,288*sy);cubicTo(348*sx,298*sy,371*sx,313*sy,371*sx,340*sy);cubicTo(371*sx,374*sy,342*sx,395*sy,294*sx,395*sy);lineTo(162*sx,395*sy)}
    drawPath(mark,Brush.linearGradient(listOf(Color(0xFF69DDFE),Color(0xFF064BFF),Color(0xFF27F1D8))),style=Stroke(58*sx,cap=StrokeCap.Round,join=PathJoin.Round))
}}
@Composable private fun BrandHeader(nav:NavHostController?=null){Row(verticalAlignment=Alignment.CenterVertically){LogoMark(42);Spacer(Modifier.width(10.dp));Text("SYNQR",fontSize=22.sp,fontWeight=FontWeight.Black,color=Ink);Spacer(Modifier.weight(1f));IconButton(onClick={nav?.navigate("notifications")}){Icon(Icons.Default.NotificationsNone,null,tint=Ink)}}}
@Composable private fun HomeScreen(nav:NavHostController)=Page{
    BrandHeader(nav);Spacer(Modifier.height(24.dp))
    Text("Один QR-код — целая бизнес-экосистема",fontSize=29.sp,lineHeight=35.sp,fontWeight=FontWeight.Black,color=Ink)
    Text("Находите услуги, записывайтесь и управляйте бизнесом без звонков.",color=Muted,modifier=Modifier.padding(top=10.dp))
    Spacer(Modifier.height(22.dp))
    Surface(shape=RoundedCornerShape(24.dp),color=Blue,modifier=Modifier.fillMaxWidth().clickable{nav.navigate("catalog")}){Column(Modifier.padding(22.dp)){Text("Найти услугу",color=Color.White,fontWeight=FontWeight.Bold,fontSize=21.sp);Text("Каталог компаний и специалистов",color=Color.White.copy(.82f));Spacer(Modifier.height(16.dp));Text("Открыть каталог  →",color=Color.White,fontWeight=FontWeight.Bold)}}
    Spacer(Modifier.height(12.dp));SectionCard("Я предприниматель","Открыть кабинет бизнеса",Icons.Default.Storefront){nav.navigate("business")}
    SectionCard("Мои записи","Планируемые и завершённые визиты",Icons.Default.CalendarMonth){nav.navigate("bookings")}
    SectionCard("Уведомления","Важные события и обновления",Icons.Default.Notifications){nav.navigate("notifications")}
}
@Composable private fun CatalogScreen(nav:NavHostController)=Page{
    BrandHeader(nav);var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var loading by remember{mutableStateOf(true)};var error by remember{mutableStateOf("")}
    LaunchedEffect(Unit){runCatching{Api.businesses()}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"};loading=false}
    Text("Каталог бизнесов",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink,modifier=Modifier.padding(vertical=12.dp))
    if(loading)CircularProgressIndicator()
    if(error.isNotBlank())Text(error,color=Color.Red)
    if(!loading&&rows.isEmpty()&&error.isBlank())Text("Пока нет опубликованных бизнесов.",color=Muted)
    rows.forEach{b->SectionCard(b.name,"${b.category} · ${b.city}",Icons.Default.Storefront){nav.navigate("business/${b.id}")}}
    OutlinedButton(onClick={nav.navigate("search")},modifier=Modifier.fillMaxWidth()){Text("Поиск по каталогу")}
}
@Composable private fun SearchScreen(nav:NavHostController)=Page{
    BrandHeader(nav);var q by remember{mutableStateOf("")};var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var busy by remember{mutableStateOf(false)}
    Text("Поиск",fontSize=25.sp,fontWeight=FontWeight.Bold,color=Ink)
    OutlinedTextField(q,{q=it},modifier=Modifier.fillMaxWidth(),label={Text("Название, услуга или город")},singleLine=true)
    Button(onClick={busy=true},modifier=Modifier.fillMaxWidth()){Text("Найти")}
    LaunchedEffect(busy){if(busy){rows=runCatching{Api.businesses(q)}.getOrDefault(emptyList());busy=false}}
    rows.forEach{SectionCard(it.name,"${it.category} · ${it.city}",Icons.Default.Storefront){nav.navigate("business/${it.id}")}}
}
@Composable private fun BusinessScreen(id:String,user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);var biz by remember{mutableStateOf<Biz?>(null)};var services by remember{mutableStateOf<List<Service>>(emptyList())};var error by remember{mutableStateOf("")}
    LaunchedEffect(id){runCatching{Api.businesses().firstOrNull{it.id==id}}.onSuccess{biz=it}.onFailure{error=it.message?:"Ошибка"};if(biz!=null)services=runCatching{Api.services(id)}.getOrDefault(emptyList())}
    if(biz==null){Text(if(error.isBlank())"Загрузка карточки…" else error,color=Muted)}else{
        Text(biz!!.name,fontSize=27.sp,fontWeight=FontWeight.Black,color=Ink);Text("${biz!!.category} · ${biz!!.city}",color=Muted)
        Text(biz!!.description,color=Ink,modifier=Modifier.padding(vertical=12.dp));Text(biz!!.address,color=Muted)
        Text("Услуги",fontSize=21.sp,fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=18.dp))
        services.forEach{s->SectionCard(s.name,"${s.price} ₽ · ${s.duration} мин",Icons.Default.EventAvailable){if(user==null)nav.navigate("auth")else nav.navigate("booking/${biz!!.id}/${s.id}")}}
    }
}
@Composable private fun BookingScreen(businessId:String,serviceId:String,user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav)
    var biz by remember{mutableStateOf<Biz?>(null)};var service by remember{mutableStateOf<Service?>(null)}
    var date by remember{mutableStateOf(SimpleDateFormat("yyyy-MM-dd",Locale.US).format(Date()))}
    var time by remember{mutableStateOf("12:00")};var clientName by remember{mutableStateOf(user?.name?:"")};var phone by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    LaunchedEffect(businessId,serviceId){biz=runCatching{Api.businesses().firstOrNull{it.id==businessId}}.getOrNull();service=runCatching{Api.services(businessId).firstOrNull{it.id==serviceId}}.getOrNull()}
    Text("Запись на услугу",fontSize=25.sp,fontWeight=FontWeight.Black,color=Ink)
    if(service==null||biz==null)Text("Загружаем услугу…",color=Muted) else {
        Text(biz!!.name,fontWeight=FontWeight.Bold,color=Ink);Text("${service!!.name} · ${service!!.price} ₽ · ${service!!.duration} мин",color=Muted)
        OutlinedTextField(date,{date=it},label={Text("Дата (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(time,{time=it},label={Text("Время (ЧЧ:ММ)")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(clientName,{clientName=it},label={Text("Ваше имя")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(phone,{phone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
        if(message.isNotBlank())Text(message,color=if(message.startsWith("Запись"))Teal else Color.Red)
        Button(enabled=!busy&&user!=null&&date.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))&&time.matches(Regex("\\d{2}:\\d{2}"))&&clientName.isNotBlank(),onClick={
            busy=true;scope.launch{runCatching{Api.createBooking(user!!,biz!!,service!!,date,time,clientName,phone)}.onSuccess{message="Запись отправлена. Статус можно проверить в разделе «Записи»."}.onFailure{message=it.message?:"Не удалось создать запись"};busy=false}
        },modifier=Modifier.fillMaxWidth()){Text(if(busy)"Отправляем…" else "Подтвердить запись")}
        if(user==null)TextButton(onClick={nav.navigate("auth")}){Text("Сначала войдите в аккаунт")}
    }
}
\n@Composable private fun BookingsScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Мои записи",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())};var error by remember{mutableStateOf("")}
    LaunchedEffect(user?.id){if(user!=null)runCatching{Api.bookings(user)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
    if(user==null){Text("Войдите, чтобы увидеть свои записи.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else if(error.isNotBlank())Text(error,color=Color.Red)
    else if(rows.isEmpty())Text("Записей пока нет.",color=Muted)
    rows.forEach{b->SectionCard(b.optString("svc_name","Запись"),"${b.optString("starts_at")} · ${b.optString("status")}",Icons.Default.CalendarMonth){}}
}
@Composable private fun ProfileScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Профиль",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите или создайте аккаунт SYNQR.",color=Muted);Button(onClick={nav.navigate("auth")}){Text("Войти / регистрация")}}
    else{Text(user.name,fontWeight=FontWeight.Bold,fontSize=19.sp,color=Ink);Text(user.email,color=Muted);Text("Роль: ${user.role}",color=Muted);SectionCard("Кабинет предпринимателя","Управление вашим бизнесом",Icons.Default.Storefront){nav.navigate("business")};SectionCard("Уведомления","Центр событий",Icons.Default.Notifications){nav.navigate("notifications")}}
}
@Composable private fun AuthScreen(context:Context,onDone:(SynqrUser?)->Unit)=Page{
    var email by remember{mutableStateOf("")};var password by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var signup by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    Text("SYNQR",fontSize=29.sp,fontWeight=FontWeight.Black,color=Ink);Text(if(signup)"Создать аккаунт":"Вход в аккаунт",fontSize=22.sp,fontWeight=FontWeight.Bold,color=Ink)
    if(signup)OutlinedTextField(name,{name=it},label={Text("Ваше имя")},modifier=Modifier.fillMaxWidth())
    OutlinedTextField(email,{email=it},label={Text("Email")},modifier=Modifier.fillMaxWidth())
    OutlinedTextField(password,{password=it},label={Text("Пароль")},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
    if(error.isNotBlank())Text(error,color=Color.Red)
    Button(enabled=!busy&&email.contains("@")&&password.length>=6,onClick={busy=true;scope.launch{runCatching{if(signup)Api.signup(email,password,name)?:throw IllegalStateException("Проверьте почту для подтверждения регистрации") else Api.login(email,password)}.onSuccess{onDone(it)}.onFailure{error=it.message?:"Ошибка входа"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(busy)"Подождите…" else if(signup)"Зарегистрироваться" else "Войти")}
    TextButton(onClick={signup=!signup;error=""}){Text(if(signup)"Уже есть аккаунт? Войти" else "Создать аккаунт")}
}
@Composable private fun BusinessCabinetScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Мой бизнес",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы открыть кабинет предпринимателя.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var err by remember{mutableStateOf("")};LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{rows=it}.onFailure{err=it.message?:"Ошибка"}}
        if(err.isNotBlank())Text(err,color=Color.Red)
        if(rows.isEmpty()&&err.isBlank())Text("У вас пока нет карточки бизнеса. Создание карточки доступно на сайте SYNQR.",color=Muted)
        rows.forEach{SectionCard(it.name,"${it.city} · ${it.address}",Icons.Default.Storefront){}}
    }
}
@Composable private fun InfoScreen(title:String,subtitle:String)=Page{BrandHeader();Text(title,fontSize=25.sp,fontWeight=FontWeight.Bold,color=Ink);Text(subtitle,color=Muted)}
@Composable private fun SectionCard(title:String,subtitle:String,icon:androidx.compose.ui.graphics.vector.ImageVector,onClick:()->Unit){
    Surface(modifier=Modifier.fillMaxWidth().padding(bottom=10.dp).clickable(onClick=onClick),shape=RoundedCornerShape(18.dp),color=Color.White,shadowElevation=1.dp){
        Row(Modifier.padding(16.dp),verticalAlignment=Alignment.CenterVertically){Surface(shape=RoundedCornerShape(13.dp),color=Blue.copy(alpha=.09f)){Box(Modifier.size(44.dp),contentAlignment=Alignment.Center){Icon(icon,null,tint=Blue)}};Spacer(Modifier.width(13.dp));Column(Modifier.weight(1f)){Text(title,color=Ink,fontWeight=FontWeight.SemiBold);Text(subtitle,color=Muted,fontSize=12.sp)};Icon(Icons.Default.ChevronRight,null,tint=Color(0xFF98A2B3))}
    }
}
