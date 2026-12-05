package ru.synqr.app

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch

@Composable internal fun ProfileScreen(user:SynqrUser?,nav:NavHostController,onLogout:()->Unit)=Page{
    BrandHeader(nav);Text("Профиль",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите или создайте аккаунт SYNQR.",color=Muted);Button(onClick={nav.navigate("auth")}){Text("Войти / регистрация")}}
    else{
        var name by remember{mutableStateOf(user.name)};var phone by remember{mutableStateOf("")};var city by remember{mutableStateOf("")}
        var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.profileDetails(user)}.onSuccess{name=it.optString("full_name",user.name);phone=it.optString("phone");city=it.optString("city")}}
        Text(user.email,color=Muted);Text("Роль: ${user.role}",color=Muted)
        OutlinedTextField(name,{name=it},label={Text("Имя")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(phone,{phone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(city,{city=it},label={Text("Город")},modifier=Modifier.fillMaxWidth())
        Button(enabled=!busy&&name.trim().length>=2,onClick={busy=true;scope.launch{runCatching{Api.updateProfile(user,name.trim(),phone,city)}.onSuccess{message="Профиль сохранён"}.onFailure{message=it.message?:"Не удалось сохранить"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(busy)"Сохраняем…" else "Сохранить профиль")}
        if(message.isNotBlank())Text(message,color=if(message=="Профиль сохранён")Teal else Color.Red)
        SectionCard("Мои записи","История и статусы визитов",Icons.Default.CalendarMonth){nav.navigate("bookings")}
        SectionCard("Избранное","Сохранённые компании",Icons.Default.Favorite){nav.navigate("favorites")}
        SectionCard("Лояльность","Бонусные баллы и персональные предложения",Icons.Default.Stars){nav.navigate("loyalty")}
        SectionCard("NEXUS","Деловая сеть SYNQR",Icons.Default.Hub){nav.navigate("nexus")}
        SectionCard("QR & Smart Link","Ваш QR-код и ссылка",Icons.Default.QrCode2){nav.navigate("qr")}
        SectionCard("Безопасность","Telegram 2FA и смена пароля",Icons.Default.Security){nav.navigate("security")}
        SectionCard("Поддержка","Связаться с командой SYNQR",Icons.Default.SupportAgent){nav.navigate("support")}
        if(user.role=="BUSINESS")SectionCard("Кабинет предпринимателя","Управление вашим бизнесом",Icons.Default.Storefront){nav.navigate("business")}
        if(user.role=="ADMIN"||user.role=="OWNER")SectionCard("Администрирование","Модерация и управление платформой",Icons.Default.AdminPanelSettings){nav.navigate("admin")}
        OutlinedButton(onClick=onLogout,modifier=Modifier.fillMaxWidth()){Text("Выйти из аккаунта")}
    }
}
@Composable internal fun AuthScreen(onDone:(SynqrUser?)->Unit)=Page{
    var signup by remember{mutableStateOf(false)};var role by remember{mutableStateOf("CLIENT")};var loginKind by remember{mutableStateOf("regular")}
    var email by remember{mutableStateOf("")};var password by remember{mutableStateOf("")};var name by remember{mutableStateOf("")}
    var business by remember{mutableStateOf("")};var category by remember{mutableStateOf("Частные специалисты")};var categoryOpen by remember{mutableStateOf(false)};var city by remember{mutableStateOf("")};var phone by remember{mutableStateOf("")};var description by remember{mutableStateOf("")}
    var otp by remember{mutableStateOf(false)};var code by remember{mutableStateOf("")};var challenge by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    Text("SYNQR",fontSize=29.sp,fontWeight=FontWeight.Black,color=Ink);Text(if(otp)"Подтверждение почты" else if(signup)"Создать аккаунт" else if(challenge.isNotBlank())"Подтверждение входа" else "Вход в аккаунт",fontSize=22.sp,fontWeight=FontWeight.Bold,color=Ink)
    if(otp)Text("Введите шестизначный код из письма, отправленного на $email.",color=Muted)
    if(!signup&&!otp&&challenge.isBlank()){Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=loginKind=="regular",onClick={loginKind="regular"},label={Text("Обычный вход")});FilterChip(selected=loginKind=="admin",onClick={loginKind="admin"},label={Text("Администратор")})}}
    if(signup&&!otp){Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=role=="CLIENT",onClick={role="CLIENT"},label={Text("Я клиент")});FilterChip(selected=role=="BUSINESS",onClick={role="BUSINESS"},label={Text("Я предприниматель")})}
        OutlinedTextField(name,{name=it},label={Text("Ваше имя")},modifier=Modifier.fillMaxWidth())
    }
    if(!otp&&challenge.isBlank()){
        OutlinedTextField(email,{email=it},label={Text("Email")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(password,{password=it},label={Text("Пароль")},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
    }
    if(signup&&role=="BUSINESS"&&!otp){
        Text("Данные карточки бизнеса",fontWeight=FontWeight.Bold,color=Ink)
        OutlinedTextField(business,{business=it},label={Text("Название бизнеса")},modifier=Modifier.fillMaxWidth())
        Box{
            OutlinedButton(onClick={categoryOpen=true},modifier=Modifier.fillMaxWidth()){Text("Категория: $category")}
            DropdownMenu(expanded=categoryOpen,onDismissRequest={categoryOpen=false}){
                listOf("Салоны красоты","Автосервисы","Образование","Спорт","Частные специалисты","Ремонт").forEach{item->
                    DropdownMenuItem(text={Text(item)},onClick={category=item;categoryOpen=false})
                }
            }
        }
        OutlinedTextField(city,{city=it},label={Text("Город")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(phone,{phone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(description,{description=it},label={Text("Описание (от 10 символов)")},modifier=Modifier.fillMaxWidth(),minLines=3)
    }
    if(otp||challenge.isNotBlank())OutlinedTextField(code,{code=it.filter(Char::isDigit).take(6)},label={Text(if(otp)"Код из письма" else "Код из Telegram")},modifier=Modifier.fillMaxWidth())
    if(error.isNotBlank())Text(error,color=Color.Red,fontSize=13.sp)
    Button(enabled=!busy&&(if(otp||challenge.isNotBlank())code.length==6 else email.contains("@")&&password.length>=(if(signup)8 else 6)&&(!signup||name.isNotBlank())),onClick={
        busy=true;error=""
        scope.launch{
            try{
                if(otp){
                    val u=Api.verifySignup(email,code,name)
                    if(role=="BUSINESS")Api.createBusiness(u,business,category,city,phone,description)
                    onDone(u)
                }else if(challenge.isNotBlank()){
                    val u=Api.verifyTwoFactor(challenge,code)
                    if(loginKind=="admin"&&u.role!="ADMIN"&&u.role!="OWNER"){Api.clearSession();error="У аккаунта нет прав администратора"}
                    else if(loginKind=="regular"&&(u.role=="ADMIN"||u.role=="OWNER")){Api.clearSession();error="Для этого аккаунта выберите вход администратора"}
                    else onDone(u)
                }else if(signup){
                    if(role=="BUSINESS"&&(business.length<2||city.isBlank()||phone.length<6||description.length<10))throw IllegalStateException("Заполните все данные карточки бизнеса.")
                    val u=Api.signup(email,password,name,role)
                    if(u==null){otp=true;error="Код подтверждения отправлен на почту."}
                    else{if(role=="BUSINESS")Api.createBusiness(u,business,category,city,phone,description);onDone(u)}
                }else{
                    val u=Api.login(email,password)
                    if(loginKind=="admin"&&u.role!="ADMIN"&&u.role!="OWNER")error="У аккаунта нет прав администратора"
                    else if(loginKind=="regular"&&(u.role=="ADMIN"||u.role=="OWNER"))error="Для этого аккаунта выберите вход администратора"
                    else onDone(u)
                }
            }catch(e:TwoFactorRequired){challenge=e.challengeId;error=e.message?:"Введите код из Telegram."}
            catch(e:Exception){error=e.message?:"Не удалось выполнить действие."}
            busy=false
        }
    },modifier=Modifier.fillMaxWidth()){Text(if(busy)"Подождите…" else if(otp)"Подтвердить почту" else if(challenge.isNotBlank())"Подтвердить вход" else if(signup)"Зарегистрироваться" else "Войти")}
    if(!otp&&challenge.isBlank())TextButton(onClick={signup=!signup;error=""}){Text(if(signup)"Уже есть аккаунт? Войти" else "Создать аккаунт")}
    if(otp||challenge.isNotBlank())TextButton(onClick={otp=false;challenge="";code="";error=""}){Text("Назад")}
}
@Composable internal fun BusinessCabinetScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Кабинет предпринимателя",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы открыть кабинет предпринимателя.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else if(user.role!="BUSINESS"&&user.role!="OWNER"&&user.role!="ADMIN"){Text("Этот раздел доступен предпринимателям.")}
    else{
        var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)}
        var services by remember{mutableStateOf<List<Service>>(emptyList())};var bookings by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())}
        var name by remember{mutableStateOf("")};var price by remember{mutableStateOf("")};var duration by remember{mutableStateOf("30")};var editName by remember{mutableStateOf("")};var editDescription by remember{mutableStateOf("")};var editAddress by remember{mutableStateOf("")};var editCity by remember{mutableStateOf("")};var editPhone by remember{mutableStateOf("")}
        var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};var tab by remember{mutableIntStateOf(0)};val scope= rememberCoroutineScope();val context=LocalContext.current
        val coverPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->if(uri!=null&&selected!=null){busy=true;scope.launch{runCatching{Api.uploadBusinessImage(context,user,selected!!.id,uri,"banner_url")}.onSuccess{error="Обложка обновлена";rows=Api.myBusinesses(user);selected=rows.firstOrNull{it.id==selected?.id}}.onFailure{error=it.message?:"Не удалось загрузить обложку"};busy=false}}}
        val logoPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->if(uri!=null&&selected!=null){busy=true;scope.launch{runCatching{Api.uploadBusinessImage(context,user,selected!!.id,uri,"image_url")}.onSuccess{error="Логотип обновлён";rows=Api.myBusinesses(user);selected=rows.firstOrNull{it.id==selected?.id}}.onFailure{error=it.message?:"Не удалось загрузить логотип"};busy=false}}}
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{rows=it;selected=it.firstOrNull()}.onFailure{error=it.message?:"Ошибка"}}
        LaunchedEffect(selected?.id){val b=selected;if(b!=null){services=runCatching{Api.services(b.id)}.getOrDefault(emptyList());bookings=runCatching{Api.ownerBookings(user,b.id)}.getOrDefault(emptyList());editName=b.name;editDescription=b.description;editAddress=b.address;editCity=b.city;editPhone=b.phone}}
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(rows.isEmpty()&&error.isBlank())Text("Карточек бизнеса пока нет. Создайте её при регистрации предпринимателя.",color=Muted)
        if(rows.size>1)rows.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        selected?.let{b->
            Text(b.name,fontSize=20.sp,fontWeight=FontWeight.Bold,color=Ink)
            OutlinedButton(onClick={nav.navigate("syncore")},modifier=Modifier.fillMaxWidth()){Text("Открыть SYNCORE")}
            OutlinedButton(onClick={nav.navigate("subscription")},modifier=Modifier.fillMaxWidth()){Text("Тариф и подписка")}
            OutlinedButton(onClick={nav.navigate("crm")},modifier=Modifier.fillMaxWidth()){Text("CRM · Клиенты и лояльность")}
            OutlinedButton(onClick={nav.navigate("promotion-manager")},modifier=Modifier.fillMaxWidth()){Text("Акции и предложения")}
            OutlinedButton(onClick={nav.navigate("verification")},modifier=Modifier.fillMaxWidth()){Text("Верификация бизнеса")}
            Text("Статус: ${b.category} · ${b.city}",color=Muted)
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                FilterChip(selected=tab==0,onClick={tab=0},label={Text("Услуги")})
                FilterChip(selected=tab==1,onClick={tab=1},label={Text("Записи")})
                FilterChip(selected=tab==2,onClick={tab=2},label={Text("Карточка")})
            }
            if(tab==0){
                services.forEach{s->SectionCard(s.name,"${s.price} ₽ · ${s.duration} мин",Icons.Default.Storefront){};TextButton(onClick={scope.launch{runCatching{Api.deactivateService(user,s.id)}.onSuccess{services=Api.services(b.id)}.onFailure{error=it.message?:"Ошибка"}}}){Text("Архивировать услугу")}}
                Text("Добавить услугу",fontWeight=FontWeight.Bold,color=Ink)
                OutlinedTextField(name,{name=it},label={Text("Название услуги")},modifier=Modifier.fillMaxWidth())
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                    OutlinedTextField(price,{price=it.filter(Char::isDigit)},label={Text("Цена ₽")},modifier=Modifier.weight(1f))
                    OutlinedTextField(duration,{duration=it.filter(Char::isDigit)},label={Text("Минуты")},modifier=Modifier.weight(1f))
                }
                Button(enabled=!busy&&name.isNotBlank()&&price.toIntOrNull()!=null&&duration.toIntOrNull()!=null,onClick={busy=true;scope.launch{runCatching{Api.addService(user,b.id,name,price.toInt(),duration.toInt())}.onSuccess{services=Api.services(b.id);name="";price="";duration="30";error=""}.onFailure{error=it.message?:"Не удалось добавить услугу"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(busy)"Сохраняем…" else "Добавить услугу")}
            }else if(tab==1){
                if(bookings.isEmpty())Text("Записей пока нет.",color=Muted)
                bookings.forEach{booking->
                    val id=booking.optString("id");val status=booking.optString("status")
                    SectionCard(booking.optString("svc_name","Запись"),"${booking.optString("starts_at")} · ${booking.optString("client_name")} · ${status}",Icons.Default.CalendarMonth){}
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        if(status=="pending")Button(onClick={scope.launch{runCatching{Api.updateBookingStatus(user,id,"confirmed")}.onSuccess{bookings=Api.ownerBookings(user,b.id)}.onFailure{error=it.message?:"Ошибка"}}}){Text("Подтвердить")}
                        if(status=="pending")OutlinedButton(onClick={scope.launch{runCatching{Api.updateBookingStatus(user,id,"rejected")}.onSuccess{bookings=Api.ownerBookings(user,b.id)}.onFailure{error=it.message?:"Ошибка"}}}){Text("Отклонить")}
                        if(status=="confirmed")OutlinedButton(onClick={scope.launch{runCatching{Api.updateBookingStatus(user,id,"done")}.onSuccess{bookings=Api.ownerBookings(user,b.id)}.onFailure{error=it.message?:"Ошибка"}}}){Text("Завершить")}
                    }
                }
            }else{
                Text("Редактирование карточки бизнеса",fontWeight=FontWeight.Bold,color=Ink)
                OutlinedTextField(editName,{editName=it},label={Text("Название бизнеса")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(editDescription,{editDescription=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth(),minLines=3)
                OutlinedTextField(editAddress,{editAddress=it},label={Text("Адрес")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(editCity,{editCity=it},label={Text("Город")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(editPhone,{editPhone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
                Button(enabled=!busy&&editName.isNotBlank()&&editCity.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.updateBusiness(user,b.id,editName,editDescription,editAddress,editCity,editPhone)}.onSuccess{error="Карточка сохранена";rows=Api.myBusinesses(user);selected=rows.firstOrNull{it.id==b.id}}.onFailure{error=it.message?:"Не удалось сохранить карточку"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(busy)"Сохраняем…" else "Сохранить карточку")}
            }
        }
    }
}
@Composable internal fun NotificationsScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Уведомления",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы просматривать уведомления.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var rows by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.notifications(user)}.onSuccess{rows=it}.onFailure{error=it.message?:"Ошибка"}}
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(rows.isEmpty()&&error.isBlank())Text("Пока нет уведомлений.",color=Muted)
        rows.forEach{n->
            val id=n.optString("id");val read=n.optBoolean("is_read")
            SectionCard(n.optString("title","Уведомление"),n.optString("body").ifBlank{n.optString("created_at")},Icons.Default.Notifications){}
            if(!read)TextButton(onClick={scope.launch{runCatching{Api.markNotificationRead(user,id)}.onSuccess{rows=Api.notifications(user)}}}){Text("Отметить прочитанным")}
        }
    }
}

@Composable internal fun AdminScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("NEXUS · CONTROL CENTER",fontSize=24.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null||user.role!="ADMIN"&&user.role!="OWNER"){Text("Нет доступа к административному разделу.",color=Muted)}
    else{
        var tab by remember{mutableIntStateOf(0)}
        var pending by remember{mutableStateOf<List<Biz>>(emptyList())};var users by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())};var feedback by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())};var plans by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())};var businesses by remember{mutableStateOf<List<Biz>>(emptyList())}
        var error by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var selectedPlan by remember{mutableStateOf("FREE")};var verifications by remember{mutableStateOf<List<org.json.JSONObject>>(emptyList())};var verified by remember{mutableStateOf<List<Biz>>(emptyList())};var verifyReason by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{pending=Api.pendingBusinesses(user);users=Api.adminUsers(user);feedback=Api.adminFeedback(user);plans=Api.subscriptionPlans();businesses=Api.myBusinesses(user)+Api.businesses();verifications=Api.adminVerifications(user);verified=Api.adminVerifiedBusinesses(user)}.onFailure{error=it.message?:"Ошибка загрузки панели"}}
        Row(horizontalArrangement=Arrangement.spacedBy(5.dp)){listOf("Модерация","Пользователи","Поддержка","Тарифы","Верификация").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}}
        if(error.isNotBlank())Text(error,color=Color.Red)
        when(tab){
            0->{
                Text("Новые карточки бизнеса: ${pending.size}",fontWeight=FontWeight.Bold,color=Ink)
                if(pending.isEmpty())Text("Заявок на модерацию нет.",color=Muted)
                pending.forEach{b->
                    SectionCard(b.name,"${b.category} · ${b.city} · ${b.address}",Icons.Default.Storefront){}
                    Text(b.description,color=Muted)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.moderateBusiness(user,b.id,true)}.onSuccess{pending=Api.pendingBusinesses(user)}.onFailure{error=it.message?:"Ошибка модерации"};busy=false}}){Text("Одобрить")}
                        OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.moderateBusiness(user,b.id,false,"Отклонено администратором")}.onSuccess{pending=Api.pendingBusinesses(user)}.onFailure{error=it.message?:"Ошибка модерации"};busy=false}}){Text("Отклонить")}
                    }
                }
            }
            1->{
                Text("Пользователи платформы: ${users.size}",fontWeight=FontWeight.Bold,color=Ink)
                users.forEach{u->
                    SectionCard(u.optString("full_name","Пользователь"),"${u.optString("email")} · ${u.optString("role")}",Icons.Default.Person){}
                    OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.adminBlockUser(user,u.optString("id"),"Временная блокировка из SYNQR Android",7)}.onSuccess{error="Пользователь заблокирован на 7 дней"}.onFailure{error=it.message?:"Не удалось заблокировать"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Заблокировать на 7 дней")}
                }
            }
            2->{
                Text("Обращения пользователей: ${feedback.size}",fontWeight=FontWeight.Bold,color=Ink)
                feedback.forEach{f->AdminFeedbackItem(user,f){feedback=Api.adminFeedback(user)}}
            }
            4->{
                Text("Заявки на подтверждение бизнеса",fontWeight=FontWeight.Bold,color=Ink)
                val pendingVerifications=verifications.filter{it.optString("status")=="pending"}
                if(pendingVerifications.isEmpty())Text("Новых заявок нет.",color=Muted)
                pendingVerifications.forEach{v->
                    val biz=v.optJSONObject("businesses")
                    SectionCard(biz?.optString("name")?:"Бизнес", "${biz?.optString("city").orEmpty()} · ${v.optString("created_at")}",Icons.Default.VerifiedUser){}
                    Text(v.optString("link"),color=Blue)
                    if(v.optString("reason").isNotBlank())Text("Причина: ${v.optString("reason")}",color=Muted)
                    OutlinedTextField(verifyReason,{verifyReason=it},label={Text("Причина решения")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.decideVerification(user,v.optString("id"),true,verifyReason)}.onSuccess{verifications=Api.adminVerifications(user);verified=Api.adminVerifiedBusinesses(user);error="Знак подтверждения выдан"}.onFailure{error=it.message?:"Ошибка верификации"};busy=false}}){Text("Одобрить")}
                        OutlinedButton(enabled=!busy&&verifyReason.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.decideVerification(user,v.optString("id"),false,verifyReason)}.onSuccess{verifications=Api.adminVerifications(user);error="Заявка отклонена"}.onFailure{error=it.message?:"Ошибка верификации"};busy=false}}){Text("Отклонить")}
                    }
                }
                Text("Бизнесы с подтверждением",fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=16.dp))
                OutlinedTextField(verifyReason,{verifyReason=it},label={Text("Причина снятия подтверждения")},modifier=Modifier.fillMaxWidth())
                verified.forEach{b->SectionCard(b.name,b.city,Icons.Default.VerifiedUser){}
                    OutlinedButton(enabled=!busy&&verifyReason.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.revokeVerification(user,b.id,verifyReason)}.onSuccess{verified=Api.adminVerifiedBusinesses(user);error="Подтверждение снято"}.onFailure{error=it.message?:"Не удалось снять знак"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Снять знак")}
                }
            }
            3->{
                Text("Тарифные планы",fontWeight=FontWeight.Bold,color=Ink)
                plans.forEach{p->SectionCard(p.optString("plan"),"${p.optInt("price_rub")} ₽ · услуг: ${p.optInt("max_services")} · сотрудников: ${p.optInt("max_employees")} · акции: ${p.optInt("max_promos")}",Icons.Default.WorkspacePremium){}}
                Text("Назначить тариф бизнесу",fontWeight=FontWeight.Bold,color=Ink)
                plans.forEach{p->FilterChip(selected=selectedPlan==p.optString("plan"),onClick={selectedPlan=p.optString("plan")},label={Text(p.optString("plan"))})}
                businesses.distinctBy{it.id}.forEach{b->SectionCard(b.name,b.city,Icons.Default.Storefront){}
                    Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.adminSetPlan(user,b.id,selectedPlan,30)}.onSuccess{error="Тариф $selectedPlan назначен на 30 дней"}.onFailure{error=it.message?:"Не удалось изменить тариф"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Назначить $selectedPlan")}
                }
            }
        }
    }
}
@Composable private fun AdminFeedbackItem(user:SynqrUser,item:org.json.JSONObject,onUpdated:suspend ()->Unit){
    var reply by remember(item.optString("id")){mutableStateOf(item.optString("reply"))};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    SectionCard(item.optString("topic"),"${item.optString("user_name")} · ${item.optString("status")} · ${item.optString("created_at")}",Icons.Default.SupportAgent){}
    Text(item.optString("message"),color=Muted)
    OutlinedTextField(reply,{reply=it},label={Text("Ответ пользователю")},modifier=Modifier.fillMaxWidth(),minLines=2)
    if(message.isNotBlank())Text(message,color=Teal)
    Button(enabled=!busy&&reply.isNotBlank(),onClick={busy=true;scope.launch{try{Api.adminReplyFeedback(user,item.optString("id"),reply);message="Ответ сохранён";onUpdated()}catch(e:Exception){message=e.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Отправить ответ")}
}
