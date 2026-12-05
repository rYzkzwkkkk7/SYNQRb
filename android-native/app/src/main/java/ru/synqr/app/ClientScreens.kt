package ru.synqr.app

import androidx.compose.foundation.*
import androidx.compose.animation.animateContentSize
import androidx.compose.ui.graphics.asImageBitmap
import coil.compose.AsyncImage
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable internal fun Page(content:@Composable ColumnScope.()->Unit){
    Column(Modifier.fillMaxSize().background(Canvas).verticalScroll(rememberScrollState()).padding(horizontal=18.dp,vertical=16.dp),content=content)
}
@Composable internal fun LogoMark(size:Int){
    val context=androidx.compose.ui.platform.LocalContext.current
    val image=remember(context){
        val svg=com.caverock.androidsvg.SVG.getFromAsset(context.assets,"synqr_logo.svg")
        svg.documentWidth=512f
        svg.documentHeight=512f
        val bitmap=android.graphics.Bitmap.createBitmap(512,512,android.graphics.Bitmap.Config.ARGB_8888)
        svg.renderToCanvas(android.graphics.Canvas(bitmap))
        bitmap.asImageBitmap()
    }
    Image(bitmap=image,contentDescription="SYNQR",modifier=Modifier.size(size.dp))
}
@Composable internal fun BrandHeader(nav:NavHostController?=null){
    Row(verticalAlignment=Alignment.CenterVertically){LogoMark(42);Spacer(Modifier.width(10.dp));Text("SYNQR",fontSize=22.sp,fontWeight=FontWeight.Black,color=Ink);Spacer(Modifier.weight(1f));IconButton(onClick={nav?.navigate("notifications")}){Icon(Icons.Default.NotificationsNone,null,tint=Ink)}}
}
@Composable internal fun SectionCard(title:String,subtitle:String,icon:androidx.compose.ui.graphics.vector.ImageVector,onClick:()->Unit){
    Surface(modifier=Modifier.fillMaxWidth().padding(bottom=10.dp).animateContentSize().clickable(onClick=onClick),shape=RoundedCornerShape(18.dp),color=Color.White,border=androidx.compose.foundation.BorderStroke(1.dp,Blue.copy(alpha=.10f)),shadowElevation=1.dp){
        Row(Modifier.padding(16.dp),verticalAlignment=Alignment.CenterVertically){
            Surface(shape=RoundedCornerShape(13.dp),color=Blue.copy(alpha=.09f)){Box(Modifier.size(44.dp),contentAlignment=Alignment.Center){Icon(icon,null,tint=Blue)}}
            Spacer(Modifier.width(13.dp));Column(Modifier.weight(1f)){Text(title,color=Ink,fontWeight=FontWeight.SemiBold);Text(subtitle,color=Muted,fontSize=12.sp)}
            Icon(Icons.Default.ChevronRight,null,tint=Color(0xFF98A2B3))
        }
    }
}
@Composable internal fun HomeScreen(nav:NavHostController)=Page{
    BrandHeader(nav);Spacer(Modifier.height(24.dp))
    Text("Один QR-код — целая бизнес-экосистема",fontSize=29.sp,lineHeight=35.sp,fontWeight=FontWeight.Black,color=Ink)
    Text("Находите услуги, записывайтесь и управляйте бизнесом без звонков.",color=Muted,modifier=Modifier.padding(top=10.dp))
    Spacer(Modifier.height(22.dp))
    Surface(shape=RoundedCornerShape(24.dp),color=Blue,modifier=Modifier.fillMaxWidth().clickable{nav.navigate("catalog")}){
        Column(Modifier.padding(22.dp)){Text("Найти услугу",color=Color.White,fontWeight=FontWeight.Bold,fontSize=21.sp);Text("Каталог компаний и специалистов",color=Color.White.copy(.82f));Spacer(Modifier.height(16.dp));Text("Открыть каталог  →",color=Color.White,fontWeight=FontWeight.Bold)}
    }
    Spacer(Modifier.height(12.dp));SectionCard("Я предприниматель","Открыть кабинет бизнеса",Icons.Default.Storefront){nav.navigate("business")}
    SectionCard("Сканировать QR","Открыть карточку бизнеса по QR-коду",Icons.Default.QrCodeScanner){nav.navigate("scanner")}
    SectionCard("Мои записи","Планируемые и завершённые визиты",Icons.Default.CalendarMonth){nav.navigate("bookings")}
    SectionCard("Уведомления","Важные события и обновления",Icons.Default.Notifications){nav.navigate("notifications")}
}
@Composable internal fun CatalogScreen(nav:NavHostController)=Page{
    BrandHeader(nav);var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var loading by remember{mutableStateOf(true)};var error by remember{mutableStateOf("")}
    LaunchedEffect(Unit){runCatching{Api.businesses()}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"};loading=false}
    Text("Каталог бизнесов",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink,modifier=Modifier.padding(vertical=12.dp))
    if(loading)CircularProgressIndicator()
    if(error.isNotBlank())Text(error,color=Color.Red)
    if(!loading&&rows.isEmpty()&&error.isBlank())Text("Пока нет опубликованных бизнесов.",color=Muted)
    rows.forEach{b->SectionCard(b.name,listOf(b.category,b.city).filter{it.isNotBlank()}.joinToString(" · "),Icons.Default.Storefront){nav.navigate("business/${b.id}")}}
    OutlinedButton(onClick={nav.navigate("search")},modifier=Modifier.fillMaxWidth()){Text("Поиск по каталогу")}
}
@Composable internal fun SearchScreen(nav:NavHostController)=Page{
    BrandHeader(nav);var q by remember{mutableStateOf("")};var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")}
    Text("Поиск",fontSize=25.sp,fontWeight=FontWeight.Bold,color=Ink)
    OutlinedTextField(q,{q=it},modifier=Modifier.fillMaxWidth(),label={Text("Название, услуга или город")},singleLine=true)
    Button(onClick={busy=true},modifier=Modifier.fillMaxWidth()){Text("Найти")}
    LaunchedEffect(busy){if(busy){runCatching{Api.businesses(q)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"};busy=false}}
    if(error.isNotBlank())Text(error,color=Color.Red)
    rows.forEach{SectionCard(it.name,"${it.category} · ${it.city}",Icons.Default.Storefront){nav.navigate("business/${it.id}")}}
}
@Composable internal fun BusinessScreen(id:String,user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);var biz by remember{mutableStateOf<Biz?>(null)};var services by remember{mutableStateOf<List<Service>>(emptyList())};var error by remember{mutableStateOf("")};var reviews by remember{mutableStateOf<List<JSONObject>>(emptyList())};var promotions by remember{mutableStateOf<List<JSONObject>>(emptyList())};var favorite by remember{mutableStateOf(false)};var favoriteBusy by remember{mutableStateOf(false)};val scope= rememberCoroutineScope()
    LaunchedEffect(id){runCatching{Api.businesses().firstOrNull{it.id==id}}.onSuccess{biz=it}.onFailure{error=it.message?:"Ошибка"};if(biz!=null)services=runCatching{Api.services(id)}.getOrDefault(emptyList());if(user!=null)favorite=runCatching{Api.favoriteBusinesses(user!!).any{it.id==id}}.getOrDefault(false);reviews=runCatching{Api.reviews(id)}.getOrDefault(emptyList());promotions=runCatching{Api.businessPromotions(id)}.getOrDefault(emptyList())}
    if(biz==null)Text(if(error.isBlank())"Загрузка карточки…" else error,color=Muted) else{
        if(biz!!.image.isNotBlank())AsyncImage(model=biz!!.image,contentDescription=biz!!.name,contentScale=ContentScale.Crop,modifier=Modifier.fillMaxWidth().height(190.dp).clip(RoundedCornerShape(22.dp)))
        Text(biz!!.name,fontSize=27.sp,fontWeight=FontWeight.Black,color=Ink);Text("${biz!!.category} · ${biz!!.city}",color=Muted)
        Text(biz!!.description,color=Ink,modifier=Modifier.padding(vertical=12.dp));Text(biz!!.address,color=Muted)
        if(user!=null)OutlinedButton(enabled=!favoriteBusy,onClick={favoriteBusy=true;scope.launch{runCatching{Api.toggleFavorite(user!!,biz!!.id)}.onSuccess{favorite=!favorite}.onFailure{error=it.message?:"Не удалось обновить избранное"};favoriteBusy=false}},modifier=Modifier.fillMaxWidth()){Text(if(favorite)"Убрать из избранного" else "Добавить в избранное")}
        if(promotions.isNotEmpty()){Text("Акции и предложения",fontSize=21.sp,fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=14.dp));promotions.forEach{p->SectionCard(p.optString("title"),p.optString("description"),Icons.Default.LocalOffer){};Text(when(p.optString("kind")){"percent"->"Скидка ${p.optInt("value")}%";"fixed"->"Скидка ${p.optInt("value")} ₽";else->"Специальное предложение"}+" · до ${p.optString("ends_on")}",color=Teal,fontWeight=FontWeight.Bold)}}
        if(reviews.isNotEmpty()){val avg=reviews.map{it.optInt("rating")}.average();Text("★ ${String.format(Locale.US,"%.1f",avg)} · ${reviews.size} отзывов",color=Teal,fontWeight=FontWeight.Bold);reviews.forEach{SectionCard(it.optString("client_name","Клиент"),"★ ${it.optInt("rating")} · ${it.optString("comment")}",Icons.Default.Star){}}}
        Text("Услуги",fontSize=21.sp,fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=18.dp))
        if(services.isEmpty())Text("У этого бизнеса пока нет опубликованных услуг.",color=Muted)
        services.forEach{s->SectionCard(s.name,"${s.price} ₽ · ${s.duration} мин",Icons.Default.EventAvailable){if(user==null)nav.navigate("auth")else nav.navigate("booking/${biz!!.id}/${s.id}")}}
    }
}
@Composable internal fun BookingScreen(businessId:String,serviceId:String,user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);var biz by remember{mutableStateOf<Biz?>(null)};var service by remember{mutableStateOf<Service?>(null)}
    var date by remember{mutableStateOf(SimpleDateFormat("yyyy-MM-dd",Locale.US).format(Date()))};var time by remember{mutableStateOf("")};var slots by remember{mutableStateOf<List<String>>(emptyList())};var slotsLoading by remember{mutableStateOf(false)}
    var clientName by remember{mutableStateOf(user?.name?:"")};var phone by remember{mutableStateOf("")};var employees by remember{mutableStateOf<List<JSONObject>>(emptyList())};var selectedEmployee by remember{mutableStateOf<String?>(null)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    LaunchedEffect(businessId,serviceId){biz=runCatching{Api.businesses().firstOrNull{it.id==businessId}}.getOrNull();service=runCatching{Api.services(businessId).firstOrNull{it.id==serviceId}}.getOrNull();employees=runCatching{Api.employees(businessId)}.getOrDefault(emptyList());selectedEmployee=employees.firstOrNull()?.optString("id");biz?.let{date=java.time.LocalDate.now(java.time.ZoneId.of(it.timezone)).toString()}}
    LaunchedEffect(biz?.id,service?.id,date,selectedEmployee){val b=biz;val s=service;if(b!=null&&s!=null&&date.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))){slotsLoading=true;slots=try{Api.availableTimes(b,s,date,selectedEmployee)}catch(_:Exception){emptyList()};if(time !in slots)time=slots.firstOrNull()?: "";slotsLoading=false}}
    Text("Запись на услугу",fontSize=25.sp,fontWeight=FontWeight.Black,color=Ink)
    if(service==null||biz==null)Text("Загружаем услугу…",color=Muted) else{
        Text(biz!!.name,fontWeight=FontWeight.Bold,color=Ink);Text("${service!!.name} · ${service!!.price} ₽ · ${service!!.duration} мин",color=Muted)
        OutlinedTextField(date,{date=it;time=""},label={Text("Дата (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
        if(employees.isNotEmpty()){Text("Специалист",fontWeight=FontWeight.Bold,color=Ink);Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){employees.forEach{emp->FilterChip(selected=selectedEmployee==emp.optString("id"),onClick={selectedEmployee=emp.optString("id")},label={Text(emp.optString("name"))})}}}
        Text("Свободное время",fontWeight=FontWeight.Bold,color=Ink)
        if(slotsLoading)CircularProgressIndicator() else if(slots.isEmpty())Text("На эту дату нет свободных окон. Выберите другой день.",color=Muted) else Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){slots.forEach{slot->FilterChip(selected=time==slot,onClick={time=slot},label={Text(slot)})}}
        OutlinedTextField(clientName,{clientName=it},label={Text("Ваше имя")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(phone,{phone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
        if(message.isNotBlank())Text(message,color=if(message.startsWith("Запись"))Teal else Color.Red)
        Button(enabled=!busy&&user!=null&&date.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))&&time in slots&&clientName.isNotBlank(),onClick={
            busy=true;scope.launch{runCatching{Api.createBooking(user!!,biz!!,service!!,date,time,clientName,phone,selectedEmployee,employees.firstOrNull{it.optString("id")==selectedEmployee}?.optString("name")?:"")}.onSuccess{message="Запись отправлена. Статус можно проверить в разделе «Записи»."}.onFailure{message=it.message?:"Не удалось создать запись"};busy=false}
        },modifier=Modifier.fillMaxWidth()){Text(if(busy)"Отправляем…" else "Подтвердить запись")}
        if(user==null)TextButton(onClick={nav.navigate("auth")}){Text("Сначала войдите в аккаунт")}
    }
}
@Composable internal fun BookingsScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Мои записи",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    LaunchedEffect(user?.id){if(user!=null)runCatching{Api.bookings(user)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
    if(user==null){Text("Войдите, чтобы увидеть свои записи.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else if(error.isNotBlank())Text(error,color=Color.Red) else if(rows.isEmpty())Text("Записей пока нет.",color=Muted)
    rows.forEach{b->
        val status=b.optString("status");val businessId=b.optString("business_id");val serviceId=b.optString("service_id")
        SectionCard(b.optString("svc_name","Запись"),"${b.optJSONObject("businesses")?.optString("name").orEmpty()} · ${b.optString("starts_at")} · $status",Icons.Default.CalendarMonth){}
        if(status=="pending"||status=="confirmed")TextButton(onClick={scope.launch{runCatching{Api.cancelBooking(user!!,b.optString("id"))}.onSuccess{rows=Api.bookings(user!!)}.onFailure{error=it.message?:"Не удалось отменить запись"}}}){Text("Отменить запись")}
        if(status=="done"){ReviewForm(user!!,businessId,b.optString("id"));OutlinedButton(onClick={nav.navigate("booking/$businessId/$serviceId")},modifier=Modifier.fillMaxWidth()){Text("Записаться снова")}}
    }
}
@Composable private fun ReviewForm(user:SynqrUser,businessId:String,bookingId:String){
    var rating by remember{mutableIntStateOf(5)};var comment by remember{mutableStateOf("")};var sent by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    if(sent){Text("Спасибо за отзыв!",color=Teal);return}
    Text("Оцените визит",fontWeight=FontWeight.Bold,color=Ink)
    Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){(1..5).forEach{n->FilterChip(selected=rating==n,onClick={rating=n},label={Text("★ $n")})}}
    OutlinedTextField(comment,{comment=it},label={Text("Комментарий")},modifier=Modifier.fillMaxWidth())
    if(error.isNotBlank())Text(error,color=Color.Red)
    Button(enabled=comment.length>=3,onClick={scope.launch{runCatching{Api.addReview(user,businessId,bookingId,rating,comment)}.onSuccess{sent=true}.onFailure{error=it.message?:"Не удалось отправить отзыв"}}},modifier=Modifier.fillMaxWidth()){Text("Отправить отзыв")}
}

@Composable internal fun FavoritesScreen(user:SynqrUser?,nav:NavHostController,onDeleted:()->Unit={})=Page{
    BrandHeader(nav);Text("Избранное",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы сохранять любимые компании.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var error by remember{mutableStateOf("")}
        LaunchedEffect(user.id){runCatching{Api.favoriteBusinesses(user)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(rows.isEmpty()&&error.isBlank())Text("Здесь появятся сохранённые компании.",color=Muted)
        rows.forEach{SectionCard(it.name,"${it.category} · ${it.city}",Icons.Default.Favorite){nav.navigate("business/${it.id}")}}
    }
}

@Composable internal fun InfoScreen(title:String,subtitle:String)=Page{BrandHeader();Text(title,fontSize=25.sp,fontWeight=FontWeight.Bold,color=Ink);Text(subtitle,color=Muted)}
