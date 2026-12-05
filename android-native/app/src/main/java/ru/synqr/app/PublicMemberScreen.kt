package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController

@Composable internal fun PublicMemberScreen(syname:String,nav:NavHostController)=Page{
    BrandHeader(nav)
    var profile by remember{mutableStateOf<org.json.JSONObject?>(null)}
    var businesses by remember{mutableStateOf<List<Biz>>(emptyList())}
    var error by remember{mutableStateOf("")}
    var loading by remember{mutableStateOf(true)}
    LaunchedEffect(syname){runCatching{Api.publicMember(syname)}.onSuccess{p->if(p.length()==0||p.optString("visibility")!="public"){error="Публичный профиль не найден."}else{profile=p;businesses=Api.publicMemberBusinesses(p.optString("user_id"))}}.onFailure{error=it.message?:"Не удалось загрузить профиль"};loading=false}
    if(loading)CircularProgressIndicator()
    if(error.isNotBlank())Text(error,color=Muted)
    profile?.let{p->
        Text(p.optString("display_name"),fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
        Text("@${p.optString("syname")}",color=Blue,fontWeight=FontWeight.Bold)
        if(p.optString("bio").isNotBlank())Text(p.optString("bio"),color=Muted)
        Text("Бизнесы и места работы",fontSize=20.sp,fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=18.dp))
        if(businesses.isEmpty())Text("У этого участника пока нет опубликованных бизнесов.",color=Muted)
        businesses.forEach{b->SectionCard(b.name,"${b.category} · ${b.city}",Icons.Default.Storefront){nav.navigate("business/${b.id}")}}
    }
}
