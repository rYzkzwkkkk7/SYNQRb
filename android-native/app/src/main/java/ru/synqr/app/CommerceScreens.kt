package ru.synqr.app

import android.content.Intent
import androidx.compose.foundation.Canvas
import coil.compose.AsyncImage
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun PromoScreen(nav:NavHostController)=Page{
    BrandHeader(nav);Text("Акции и предложения",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())};var error by remember{mutableStateOf("")}
    LaunchedEffect(Unit){runCatching{Api.promotions()}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
    if(error.isNotBlank())Text(error,color=Color.Red)
    if(rows.isEmpty()&&error.isBlank())Text("Активных акций пока нет.",color=Muted)
    rows.forEach{p->
        Surface(color=Color(0xFF071837),shape=RoundedCornerShape(20.dp),modifier=Modifier.fillMaxWidth().padding(bottom=12.dp)){
            Column(Modifier.padding(18.dp)){
                if(p.optString("image_url").isNotBlank())AsyncImage(model=p.optString("image_url"),contentDescription=p.optString("title"),contentScale=ContentScale.Crop,modifier=Modifier.fillMaxWidth().height(150.dp))
                Text(p.optJSONObject("businesses")?.optString("name")?:"SYNQR",color=Teal,fontSize=11.sp,fontWeight=FontWeight.Bold)
                Text(p.optString("title"),color=Ink,fontSize=19.sp,fontWeight=FontWeight.Bold)
                Text(p.optString("description"),color=Muted)
                Text(if(p.optString("kind")=="percent")"Скидка ${p.optInt("value")}%" else "Специальное предложение",color=Color(0xFF69DDFE),fontWeight=FontWeight.Bold,modifier=Modifier.padding(top=10.dp))
                Text("До ${p.optString("ends_on")}",color=Muted,fontSize=11.sp)
            }
        }
    }
}
@Composable internal fun WalletScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("SYNQRE · Кошелёк",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы просматривать баланс и историю SYNQRE.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())};var error by remember{mutableStateOf("")}
        LaunchedEffect(user.id){runCatching{Api.wallet(user)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
        val balance=rows.sumOf{it.optInt("amount")}
        Surface(color=Color(0xFF064BFF),shape=RoundedCornerShape(24.dp),modifier=Modifier.fillMaxWidth()){
            Column(Modifier.padding(22.dp)){Text("Доступный баланс",color=Color.White.copy(.8f));Text("$balance SYNQRE",color=Color.White,fontSize=32.sp,fontWeight=FontWeight.Black);Text("История начислений и списаний",color=Color.White.copy(.8f))}
        }
        if(error.isNotBlank())Text(error,color=Color.Red)
        Text("История",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink,modifier=Modifier.padding(top=18.dp))
        if(rows.isEmpty()&&error.isBlank())Text("Операций пока нет.",color=Muted)
        rows.forEach{r->SectionCard(r.optString("reason","Операция"),"${r.optString("created_at")} · ${r.optInt("amount")} SYNQRE",Icons.Default.AccountBalanceWallet){}}
    }
}
@Composable internal fun QrScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("QR & Smart Link",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    OutlinedButton(onClick={nav.navigate("scanner")},modifier=Modifier.fillMaxWidth()){Text("Сканировать QR-код")}
    if(user==null){Text("Войдите, чтобы получить персональную ссылку и QR-код.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var url by remember{mutableStateOf("")};var title by remember{mutableStateOf("Ваш QR-код")};var error by remember{mutableStateOf("")}
        val clipboard= LocalClipboardManager.current;val context= LocalContext.current
        LaunchedEffect(user.id){if(user.role=="BUSINESS"){val b=runCatching{Api.myBusinesses(user).firstOrNull()}.getOrNull();if(b!=null){url="https://synqr.ru/#/b/${b.slug}";title=b.name}else error="Сначала создайте карточку бизнеса."}else{val code=runCatching{Api.referralCode(user)}.getOrDefault("");url="https://synqr.ru/#/auth/client/$code";title="Приглашение друзей"}}
        if(error.isNotBlank())Text(error,color=Muted)
        if(url.isNotBlank()){
            Text(title,color=Ink,fontWeight=FontWeight.Bold)
            val matrix= remember(url){QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,420,420)}
            Canvas(Modifier.fillMaxWidth().aspectRatio(1f).padding(18.dp)){
                val n=matrix.width;val cell=size.width/n
                drawRoundRect(Color.White,cornerRadius=androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()))
                for(y in 0 until n)for(x in 0 until n)if(matrix[x,y])drawRect(Color(0xFF155EEF),Offset(x*cell,y*cell),androidx.compose.ui.geometry.Size(cell,cell))
            }
            Text(url,color=Muted)
            Button(onClick={clipboard.setText(AnnotatedString(url))},modifier=Modifier.fillMaxWidth()){Text("Скопировать ссылку")}
            OutlinedButton(onClick={context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,url),"Поделиться SYNQR"))},modifier=Modifier.fillMaxWidth()){Text("Поделиться")}
        }
    }
}
@Composable internal fun SupportScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Поддержка SYNQR",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы отправить обращение.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var topic by remember{mutableStateOf("")};var message by remember{mutableStateOf("")};var result by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};val scope= rememberCoroutineScope()
        Text("Опишите вопрос или проблему. Обращение сохранится в системе поддержки SYNQR.",color=Muted)
        OutlinedTextField(topic,{topic=it},label={Text("Тема обращения")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(message,{message=it},label={Text("Сообщение")},modifier=Modifier.fillMaxWidth(),minLines=5)
        if(result.isNotBlank())Text(result,color=if(result.startsWith("Отправлено"))Teal else Color.Red)
        Button(enabled=!busy&&topic.isNotBlank()&&message.length>=10,onClick={busy=true;scope.launch{runCatching{Api.sendFeedback(user,topic,message)}.onSuccess{result="Отправлено. Команда SYNQR увидит обращение в панели поддержки.";topic="";message=""}.onFailure{result=it.message?:"Не удалось отправить обращение"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(busy)"Отправляем…" else "Отправить обращение")}
    }
}

@Composable internal fun SubscriptionScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Тарифы SYNQR",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы управлять подпиской.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)}
        var plans by remember{mutableStateOf<List<JSONObject>>(emptyList())};var current by remember{mutableStateOf<JSONObject?>(null)}
        var loading by remember{mutableStateOf(true)};var error by remember{mutableStateOf("")}
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{businesses=it;selected=it.firstOrNull()}.onFailure{error=it.message?:"Ошибка"};plans=runCatching{Api.subscriptionPlans()}.getOrDefault(emptyList());loading=false}
        LaunchedEffect(selected?.id){selected?.let{current=runCatching{Api.currentSubscription(user,it.id)}.getOrNull()}}
        if(loading)CircularProgressIndicator()
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(businesses.isEmpty()&&!loading)Text("Сначала создайте карточку бизнеса.",color=Muted)
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        current?.let{Surface(color=Color(0xFF064BFF),shape=RoundedCornerShape(20.dp),modifier=Modifier.fillMaxWidth()){
            Column(Modifier.padding(18.dp)){Text("Текущая подписка",color=Color.White.copy(.8f));Text(it.optString("plan","FREE"),fontSize=26.sp,fontWeight=FontWeight.Black,color=Color.White);Text("${it.optInt("price_rub")} ₽ · ${it.optString("status")}",color=Color.White)}
        }}
        plans.forEach{p->Surface(color=Color(0xFF071837),shape=RoundedCornerShape(18.dp),modifier=Modifier.fillMaxWidth().padding(vertical=6.dp)){
            Column(Modifier.padding(18.dp)){
                Text(p.optString("plan"),fontSize=20.sp,fontWeight=FontWeight.Bold,color=Ink)
                Text(if(p.optInt("price_rub")==0)"Бесплатно" else "${p.optInt("price_rub")} ₽ / месяц",color=Teal,fontWeight=FontWeight.Bold)
                Text("Услуг: ${p.optInt("max_services")} · Сотрудников: ${p.optInt("max_employees")} · Акций: ${p.optInt("max_promos")}",color=Muted)
                Text(p.optString("features"),color=Muted)
            }
        }}
        Text("Изменение тарифа и оплата выполняются через подтверждённый платёжный сценарий SYNQR. Здесь не имитируется оплата.",color=Muted,fontSize=12.sp,modifier=Modifier.padding(vertical=12.dp))
        Button(onClick={nav.navigate("support")},modifier=Modifier.fillMaxWidth()){Text("Связаться по тарифу")}
    }
}

@Composable internal fun PromotionManagerScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Акции бизнеса",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы управлять акциями.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)};var rows by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var title by remember{mutableStateOf("")};var description by remember{mutableStateOf("")};var kind by remember{mutableStateOf("percent")};var value by remember{mutableStateOf("10")};var starts by remember{mutableStateOf(java.time.LocalDate.now().toString())};var ends by remember{mutableStateOf(java.time.LocalDate.now().plusDays(30).toString())}
        var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){businesses=runCatching{Api.myBusinesses(user)}.getOrDefault(emptyList());selected=businesses.firstOrNull()}
        LaunchedEffect(selected?.id){selected?.let{rows=runCatching{Api.myPromotions(user,it.id)}.getOrDefault(emptyList())}}
        if(businesses.isEmpty())Text("Карточка бизнеса не найдена.",color=Muted)
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        Text("Создать акцию",fontWeight=FontWeight.Bold,color=Ink)
        OutlinedTextField(title,{title=it},label={Text("Название акции")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(description,{description=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth(),minLines=2)
        Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){FilterChip(selected=kind=="percent",onClick={kind="percent"},label={Text("Скидка %")});FilterChip(selected=kind=="fixed",onClick={kind="fixed"},label={Text("Скидка ₽")});FilterChip(selected=kind=="special",onClick={kind="special"},label={Text("Спецпредложение")})}
        OutlinedTextField(value,{value=it.filter(Char::isDigit)},label={Text("Размер предложения")},modifier=Modifier.fillMaxWidth())
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(starts,{starts=it},label={Text("Начало")},modifier=Modifier.weight(1f));OutlinedTextField(ends,{ends=it},label={Text("Окончание")},modifier=Modifier.weight(1f))}
        if(error.isNotBlank())Text(error,color=Color.Red)
        Button(enabled=!busy&&selected!=null&&title.isNotBlank()&&(kind=="special"||value.toIntOrNull()?.let{it>0}==true),onClick={busy=true;scope.launch{runCatching{Api.createPromotion(user,selected!!.id,title,description,kind,value.toIntOrNull()?:0,starts,ends)}.onSuccess{rows=Api.myPromotions(user,selected!!.id);title="";description="";error=""}.onFailure{error=it.message?:"Не удалось создать акцию"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Опубликовать акцию")}
        Text("Мои акции",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink,modifier=Modifier.padding(top=16.dp))
        rows.forEach{p->SectionCard(p.optString("title"),"${p.optString("kind")} · ${p.optInt("value")} · ${p.optString("starts_on")}—${p.optString("ends_on")} · ${p.optString("status")}",Icons.Default.LocalOffer){}
            TextButton(onClick={scope.launch{runCatching{Api.updatePromotionStatus(user,p.optString("id"),if(p.optString("status")=="active")"paused" else "active")}.onSuccess{rows=Api.myPromotions(user,selected!!.id)}.onFailure{error=it.message?:"Ошибка"}}}){Text(if(p.optString("status")=="active")"Приостановить" else "Активировать")}
        }
    }
}
