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
import androidx.compose.ui.draw.drawWithContent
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
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

internal val Blue = Color(0xFF155EEF)
internal val Teal = Color(0xFF12B8A6)
internal val Ink = Color(0xFF101828)
internal val Muted = Color(0xFF526582)
internal val Canvas = Color(0xFFF5F8FF)
internal val Navy = Color(0xFF020B2B)

data class SynqrUser(val id:String,val email:String,val token:String,val refresh:String,val name:String,val role:String)
data class Biz(val id:String,val slug:String,val name:String,val category:String,val city:String,val address:String,val description:String,val image:String,val open:String="09:00",val close:String="18:00",val days:List<Int> = listOf(1,2,3,4,5,6),val timezone:String="Europe/Moscow",val phone:String="")
data class Service(val id:String,val businessId:String,val name:String,val price:Int,val duration:Int,val description:String)
class TwoFactorRequired(val challengeId:String):IllegalStateException("Код подтверждения отправлен в Telegram.")

internal object Api {
    private const val base = BuildConfig.SUPABASE_URL
    private const val key = BuildConfig.SUPABASE_ANON_KEY
    @Volatile private var activeAccess:String?=null
    @Volatile private var activeRefresh:String?=null
    var onSessionRefreshed:((String,String)->Unit)?=null
    fun setSession(user:SynqrUser){activeAccess=user.token;activeRefresh=user.refresh}
    fun clearSession(){activeAccess=null;activeRefresh=null}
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
        fun read(useToken:String?):Pair<Int,String>{
            val c=connection(path,method,useToken,body?.toString());val code=c.responseCode
            val stream=if(code in 200..299)c.inputStream else c.errorStream
            val text=stream?.bufferedReader()?.use{it.readText()}?:"";c.disconnect();return code to text
        }
        var useToken=if(token!=null)activeAccess?:token else null
        var response=read(useToken)
        if(response.first==401&&token!=null&&!activeRefresh.isNullOrBlank()){
            try{
                val rc=connection("/auth/v1/token?grant_type=refresh_token","POST",null,JSONObject().put("refresh_token",activeRefresh).toString())
                val rs=if(rc.responseCode in 200..299)rc.inputStream.bufferedReader().use{it.readText()} else rc.errorStream?.bufferedReader()?.use{it.readText()}?:"{}"
                val rj=JSONObject(rs);rc.disconnect()
                if(rj.has("access_token")){
                    activeAccess=rj.getString("access_token");activeRefresh=rj.optString("refresh_token",activeRefresh)
                    useToken=activeAccess;activeRefresh?.let{onSessionRefreshed?.invoke(activeAccess!!,it)};response=read(useToken)
                }
            }catch(_:Exception){}
        }
        if(response.first !in 200..299)throw IllegalStateException(runCatching{JSONObject(response.second.ifBlank{"{}"}).optString("message").ifBlank{JSONObject(response.second.ifBlank{"{}"}).optString("error_description")}}.getOrDefault("Ошибка сервера (${response.first})"))
        response.second
    }
    private suspend fun sessionUser(access:String,refresh:String):SynqrUser{
        activeAccess=access;activeRefresh=refresh
        val u=JSONObject(request("/auth/v1/user",token=access));val id=u.getString("id");val p=profile(access,id)
        return SynqrUser(id,u.optString("email"),access,refresh,p.first.ifBlank{u.optJSONObject("user_metadata")?.optString("name")?:u.optString("email")},p.second)
    }

    suspend fun restoreSession(id:String,email:String,token:String,refresh:String):SynqrUser{
        return try{
            val p=profile(token,id);activeAccess=token;activeRefresh=refresh;SynqrUser(id,email,token,refresh,p.first.ifBlank{email},p.second)
        }catch(_:Exception){
            val j=JSONObject(request("/auth/v1/token?grant_type=refresh_token","POST",body=JSONObject().put("refresh_token",refresh)))
            val s=j.getString("access_token");val r=j.optString("refresh_token",refresh)
            sessionUser(s,r)
        }
    }
    suspend fun login(email:String,password:String):SynqrUser {
        val j=JSONObject(request("/functions/v1/telegram-auth","POST",body=JSONObject().put("action","password-login").put("email",email).put("password",password)))
        if(j.optBoolean("requires_2fa"))throw TwoFactorRequired(j.optString("challenge_id"))
        if(!j.optBoolean("ok")||!j.has("session"))throw IllegalStateException(j.optString("error","Не удалось войти"))
        val s=j.getJSONObject("session");return sessionUser(s.getString("access_token"),s.optString("refresh_token"))
    }
    suspend fun verifyTwoFactor(challengeId:String,code:String):SynqrUser{
        val j=JSONObject(request("/functions/v1/telegram-auth","POST",body=JSONObject().put("action","verify-login-code").put("challenge_id",challengeId).put("code",code)))
        if(!j.optBoolean("ok")||!j.has("session"))throw IllegalStateException(j.optString("error","Код не принят"))
        val s=j.getJSONObject("session");return sessionUser(s.getString("access_token"),s.optString("refresh_token"))
    }
    suspend fun verifySignup(email:String,code:String,name:String):SynqrUser{
        val j=JSONObject(request("/auth/v1/verify","POST",body=JSONObject().put("type","signup").put("email",email).put("token",code)))
        val u=j.getJSONObject("user");val access=j.getString("access_token");val p=profile(access,u.getString("id"))
        val sessionUser=SynqrUser(u.getString("id"),u.optString("email"),access,j.optString("refresh_token"),p.first.ifBlank{name},p.second);setSession(sessionUser);return sessionUser
    }
    suspend fun createBusiness(user:SynqrUser,name:String,category:String,city:String,phone:String,description:String){
        val cats=JSONArray(request("/rest/v1/business_categories?select=id&name=eq.${enc(category)}",token=user.token))
        if(cats.length()==0)throw IllegalStateException("Категория не найдена")
        val slug=name.lowercase(Locale("ru")).replace(Regex("[^a-zа-я0-9]+"),"-").trim('-')+"-"+user.id.take(6)
        val row=JSONObject().put("owner_id",user.id).put("category_id",cats.getJSONObject(0).getString("id")).put("name",name).put("slug",slug).put("description",description).put("city",city).put("phone",phone).put("status","pending").put("timezone","Europe/Moscow").put("open_time","09:00").put("close_time","18:00").put("days",JSONArray(listOf(1,2,3,4,5,6))).put("owner_name",user.name)
        request("/rest/v1/businesses","POST",user.token,row)
    }
    suspend fun signup(email:String,password:String,name:String,role:String):SynqrUser? {
        val j=JSONObject(request("/auth/v1/signup","POST",body=JSONObject().put("email",email).put("password",password).put("data",JSONObject().put("name",name).put("role",role))))
        if(!j.has("access_token")) return null
        val u=j.getJSONObject("user")
        val p=profile(j.getString("access_token"),u.getString("id"))
        val sessionUser=SynqrUser(u.getString("id"),u.optString("email"),j.getString("access_token"),j.optString("refresh_token"),p.first.ifBlank{name},p.second);setSession(sessionUser);return sessionUser
    }
    suspend fun profile(token:String,id:String):Pair<String,String>{
        val a=JSONArray(request("/rest/v1/profiles?select=full_name,role&id=eq.${enc(id)}&limit=1",token=token))
        val p=if(a.length()>0)a.getJSONObject(0) else JSONObject()
        return p.optString("full_name") to p.optString("role","CLIENT")
    }
    suspend fun businesses(query:String=""):List<Biz>{
        val filter=if(query.isBlank())"" else "&or=(name.ilike.*${enc(query)}*,city.ilike.*${enc(query)}*,description.ilike.*${enc(query)}*)"
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,phone,image_url,banner_url,status,open_time,close_time,days,timezone,business_categories(name)&status=eq.approved&order=created_at.desc$filter"))
        return (0 until a.length()).map{val x=a.getJSONObject(it);val cat=x.optJSONObject("business_categories")?.optString("name")?:"";Biz(x.getString("id"),x.optString("slug"),x.optString("name"),cat,x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")},x.optString("open_time","09:00"),x.optString("close_time","18:00"),(0 until (x.optJSONArray("days")?.length()?:0)).map{idx->x.getJSONArray("days").optInt(idx)}.ifEmpty{listOf(1,2,3,4,5,6)},x.optString("timezone","Europe/Moscow"),x.optString("phone"))}
    }

    suspend fun employees(businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/employees?select=id,name,open_time,close_time&business_id=eq.${enc(businessId)}&is_active=eq.true&order=name.asc"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun businessPromotions(businessId:String,timezone:String):List<JSONObject>{
        val today=java.time.LocalDate.now(java.time.ZoneId.of(timezone)).toString()
        val a=JSONArray(request("/rest/v1/promotions?select=id,title,description,image_url,kind,value,starts_on,ends_on,status&business_id=eq.${enc(businessId)}&status=eq.active&starts_on=lte.$today&ends_on=gte.$today&order=created_at.desc&limit=30"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun services(bid:String):List<Service>{
        val a=JSONArray(request("/rest/v1/services?select=id,business_id,name,price_rub,duration_min,description&business_id=eq.${enc(bid)}&is_active=eq.true&order=name"))
        return (0 until a.length()).map{val x=a.getJSONObject(it);Service(x.getString("id"),x.getString("business_id"),x.getString("name"),x.optInt("price_rub"),x.optInt("duration_min"),x.optString("description"))}
    }
    suspend fun availableTimes(b:Biz,s:Service,date:String,employeeId:String?=null):List<String>{
        val zone=ZoneId.of(b.timezone);val day=LocalDate.parse(date);val weekday=day.dayOfWeek.value
        if(!b.days.contains(weekday))return emptyList()
        val from=day.atStartOfDay(zone).toInstant().minusSeconds(3600).toString()
        val until=day.plusDays(1).atStartOfDay(zone).toInstant().plusSeconds(3600).toString()
        val employeeFilter=employeeId?.let{"&employee_id=eq.${enc(it)}"}?:""
        val busy=JSONArray(request("/rest/v1/public_busy_slots?select=starts_at,ends_at&business_id=eq.${enc(b.id)}&starts_at=lt.${enc(until)}&ends_at=gt.${enc(from)}$employeeFilter"))
        val ranges=(0 until busy.length()).map{val x=busy.getJSONObject(it);java.time.Instant.parse(x.getString("starts_at")) to java.time.Instant.parse(x.getString("ends_at"))}
        var cursor=LocalTime.parse(b.open);val close=LocalTime.parse(b.close);val result=mutableListOf<String>()
        while(!cursor.plusMinutes(s.duration.toLong()).isAfter(close)){
            val start=day.atTime(cursor).atZone(zone).toInstant();val end=start.plusSeconds(s.duration*60L)
            if(start.isAfter(java.time.Instant.now())&&ranges.none{(a,z)->start.isBefore(z)&&end.isAfter(a)})result.add(cursor.toString().take(5))
            cursor=cursor.plusMinutes(15)
        }
        return result
    }
    suspend fun bookings(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/bookings?select=id,business_id,service_id,starts_at,status,svc_name,price_rub,duration_min,client_name,client_id,businesses(name)&client_id=eq.${enc(user.id)}&order=starts_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun createBooking(user:SynqrUser,b:Biz,s:Service,date:String,time:String,clientName:String,phone:String,employeeId:String?=null,employeeName:String=""){
        val zone=ZoneId.of(b.timezone)
        val start=LocalDate.parse(date).atTime(LocalTime.parse(time)).atZone(zone)
        val end=start.plusMinutes(s.duration.toLong())
        val body=JSONObject().put("business_id",b.id).put("service_id",s.id).put("client_id",user.id).put("starts_at",start.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)).put("ends_at",end.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)).put("status","pending").put("svc_name",s.name).put("price_rub",s.price).put("duration_min",s.duration).put("client_name",clientName).put("client_phone",phone)
        if(employeeId!=null)body.put("employee_id",employeeId).put("emp_name",employeeName)
        request("/rest/v1/bookings","POST",user.token,body)
    }
    suspend fun myBusinesses(user:SynqrUser):List<Biz>{
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,phone,image_url,banner_url,status,open_time,close_time,days,timezone,business_categories(name)&owner_id=eq.${enc(user.id)}&order=created_at.desc",token=user.token))
        return (0 until a.length()).map{val x=a.getJSONObject(it);Biz(x.getString("id"),x.optString("slug"),x.optString("name"),x.optJSONObject("business_categories")?.optString("name")?:"",x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")},x.optString("open_time","09:00"),x.optString("close_time","18:00"),(0 until (x.optJSONArray("days")?.length()?:0)).map{idx->x.getJSONArray("days").optInt(idx)}.ifEmpty{listOf(1,2,3,4,5,6)},x.optString("timezone","Europe/Moscow"),x.optString("phone"))}
    }


    suspend fun businessClients(user:SynqrUser,businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/bookings?select=client_id,client_name,client_phone,starts_at,status&business_id=eq.${enc(businessId)}&order=starts_at.desc&limit=300",token=user.token))
        val seen=mutableSetOf<String>();return (0 until a.length()).map{a.getJSONObject(it)}.filter{seen.add(it.optString("client_id"))}
    }
    suspend fun clientNotes(user:SynqrUser,businessId:String,clientId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_client_notes?select=id,note,created_at&business_id=eq.${enc(businessId)}&client_id=eq.${enc(clientId)}&order=created_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun addClientNote(user:SynqrUser,businessId:String,clientId:String,note:String){
        request("/rest/v1/business_client_notes","POST",user.token,JSONObject().put("business_id",businessId).put("client_id",clientId).put("note",note).put("created_by",user.id))
    }
    suspend fun loyaltySettings(user:SynqrUser,businessId:String):JSONObject{
        val a=JSONArray(request("/rest/v1/business_loyalty_settings?select=enabled,points_per_100_rub&business_id=eq.${enc(businessId)}&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun saveLoyaltySettings(user:SynqrUser,businessId:String,enabled:Boolean,points:Double){
        val row=JSONObject().put("business_id",businessId).put("enabled",enabled).put("points_per_100_rub",points).put("created_by",user.id).put("updated_by",user.id)
        if(loyaltySettings(user,businessId).has("enabled"))request("/rest/v1/business_loyalty_settings?business_id=eq.${enc(businessId)}","PATCH",user.token,JSONObject().put("enabled",enabled).put("points_per_100_rub",points).put("updated_by",user.id))
        else request("/rest/v1/business_loyalty_settings","POST",user.token,row)
    }


    suspend fun clientLoyaltyTransactions(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_loyalty_transactions?select=id,business_id,amount_points,kind,reason,created_at,businesses(name)&client_id=eq.${enc(user.id)}&order=created_at.desc&limit=300",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun clientOffers(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_personal_offers?select=id,title,description,kind,value,code,starts_on,ends_on,businesses(name)&client_id=eq.${enc(user.id)}&status=eq.active&order=created_at.desc&limit=100",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun loyaltyTransactions(user:SynqrUser,businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_loyalty_transactions?select=id,client_id,amount_points,kind,booking_id,reason,created_at&business_id=eq.${enc(businessId)}&order=created_at.desc&limit=500",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun addLoyaltyTransaction(user:SynqrUser,businessId:String,clientId:String,points:Int,kind:String,reason:String,bookingId:String=""){
        require(kind=="earn"||kind=="redeem"){"Недопустимый тип операции"}
        val row=JSONObject().put("business_id",businessId).put("client_id",clientId).put("amount_points",if(kind=="redeem")-points else points).put("kind",kind).put("reason",reason).put("created_by",user.id)
        if(bookingId.isNotBlank())row.put("booking_id",bookingId)
        request("/rest/v1/business_loyalty_transactions","POST",user.token,row)
    }
    suspend fun createPersonalOffer(user:SynqrUser,businessId:String,clientId:String,title:String,description:String,value:Int,starts:String,ends:String){
        request("/rest/v1/business_personal_offers","POST",user.token,JSONObject().put("business_id",businessId).put("client_id",clientId).put("title",title).put("description",description).put("kind","percent").put("value",value).put("starts_on",starts).put("ends_on",ends).put("created_by",user.id))
    }
    suspend fun cancelBooking(user:SynqrUser,bookingId:String){
        request("/rest/v1/bookings?id=eq.${enc(bookingId)}&client_id=eq.${enc(user.id)}","PATCH",user.token,JSONObject().put("status","cancelled"))
    }
    suspend fun ownerBookings(user:SynqrUser,businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/bookings?select=id,starts_at,status,svc_name,price_rub,duration_min,client_name,client_phone&business_id=eq.${enc(businessId)}&order=starts_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }


    suspend fun uploadBusinessImage(context:Context,user:SynqrUser,businessId:String,uri:android.net.Uri,field:String):String{
        require(field=="image_url"||field=="banner_url"){"Недопустимое поле изображения"}
        val bytes=withContext(Dispatchers.IO){context.contentResolver.openInputStream(uri)?.use{it.readBytes()}?:throw IllegalStateException("Не удалось прочитать изображение")}
        require(bytes.isNotEmpty()&&bytes.size<=5*1024*1024){"Изображение должно быть не больше 5 МБ"}
        val path="${user.id}/businesses/$businessId/${System.currentTimeMillis()}.jpg"
        val response=withContext(Dispatchers.IO){
            val c=URL("${BuildConfig.SUPABASE_URL}/storage/v1/object/media/$path").openConnection() as HttpURLConnection
            c.requestMethod="POST";c.doOutput=true;c.connectTimeout=20000;c.readTimeout=30000
            c.setRequestProperty("apikey",key);c.setRequestProperty("Authorization","Bearer ${user.token}")
            c.setRequestProperty("Content-Type",context.contentResolver.getType(uri)?:"image/jpeg")
            c.setRequestProperty("x-upsert","true")
            c.outputStream.use{it.write(bytes)}
            val code=c.responseCode
            val body=(if(code in 200..299)c.inputStream else c.errorStream)?.bufferedReader()?.use{it.readText()}?:""
            c.disconnect()
            if(code !in 200..299)throw IllegalStateException(runCatching{JSONObject(body).optString("message")}.getOrDefault("Ошибка загрузки изображения ($code)"))
            body
        }
        val publicUrl="${BuildConfig.SUPABASE_URL}/storage/v1/object/public/media/$path"
        request("/rest/v1/businesses?id=eq.${enc(businessId)}","PATCH",user.token,JSONObject().put(field,publicUrl))
        return publicUrl
    }
    suspend fun updateBusiness(user:SynqrUser,businessId:String,name:String,description:String,address:String,city:String,phone:String){
        request("/rest/v1/businesses?id=eq.${enc(businessId)}","PATCH",user.token,JSONObject().put("name",name).put("description",description).put("address",address).put("city",city).put("phone",phone))
    }
    suspend fun deactivateService(user:SynqrUser,serviceId:String){
        request("/rest/v1/services?id=eq.${enc(serviceId)}","PATCH",user.token,JSONObject().put("is_active",false))
    }
    suspend fun addService(user:SynqrUser,businessId:String,name:String,price:Int,duration:Int){
        request("/rest/v1/services","POST",user.token,JSONObject().put("business_id",businessId).put("name",name).put("price_rub",price).put("duration_min",duration).put("is_active",true))
    }
    suspend fun updateBookingStatus(user:SynqrUser,bookingId:String,status:String){
        request("/rest/v1/bookings?id=eq.${enc(bookingId)}","PATCH",user.token,JSONObject().put("status",status))
    }




    suspend fun syncoreRows(user:SynqrUser,businessId:String,table:String):List<JSONObject>{
        val allowed=setOf("syncore_tasks","syncore_finance_entries","syncore_inventory_items","employees","working_hours","syncore_budgets","syncore_debts","syncore_payroll_periods","syncore_payroll_items","syncore_shift_days")
        require(table in allowed)
        val order=if(table=="employees")"name.asc" else if(table=="working_hours")"weekday.asc" else "created_at.desc"
        val a=JSONArray(request("/rest/v1/$table?select=*&business_id=eq.${enc(businessId)}&order=$order&limit=200",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }

    suspend fun syncoreAddBudget(user:SynqrUser,businessId:String,kind:String,category:String,amount:Double,starts:String,ends:String,note:String){
        request("/rest/v1/syncore_budgets","POST",user.token,JSONObject().put("business_id",businessId).put("kind",kind).put("category",category).put("planned_amount",amount).put("starts_on",starts).put("ends_on",ends).put("note",note).put("created_by",user.id))
    }
    suspend fun syncoreAddDebt(user:SynqrUser,businessId:String,direction:String,counterparty:String,amount:Double,dueDate:String,note:String){
        request("/rest/v1/syncore_debts","POST",user.token,JSONObject().put("business_id",businessId).put("direction",direction).put("counterparty",counterparty).put("amount",amount).put("due_date",dueDate).put("note",note).put("created_by",user.id))
    }
    suspend fun syncoreSetShift(user:SynqrUser,businessId:String,employeeId:String,date:String,status:String){
        val filter="/rest/v1/syncore_shift_days?business_id=eq.${enc(businessId)}&employee_id=eq.${enc(employeeId)}&shift_date=eq.${enc(date)}"
        val existing=JSONArray(request(filter+"&select=id",token=user.token))
        val row=JSONObject().put("status",status).put("updated_by",user.id)
        if(existing.length()>0)request(filter,"PATCH",user.token,row)
        else request("/rest/v1/syncore_shift_days","POST",user.token,JSONObject().put("business_id",businessId).put("employee_id",employeeId).put("shift_date",date).put("status",status).put("updated_by",user.id))
    }
    suspend fun syncoreCreatePayrollPeriod(user:SynqrUser,businessId:String,title:String,starts:String,ends:String):String{
        val a=JSONArray(request("/rest/v1/syncore_payroll_periods","POST",user.token,JSONObject().put("business_id",businessId).put("title",title).put("starts_on",starts).put("ends_on",ends).put("created_by",user.id)))
        return a.getJSONObject(0).getString("id")
    }
    suspend fun syncoreAddPayrollItem(user:SynqrUser,businessId:String,periodId:String,employeeId:String,base:Double,commission:Double,bonus:Double,deduction:Double){
        request("/rest/v1/syncore_payroll_items","POST",user.token,JSONObject().put("business_id",businessId).put("period_id",periodId).put("employee_id",employeeId).put("base_amount",base).put("commission_amount",commission).put("bonus_amount",bonus).put("deduction_amount",deduction).put("calculated_amount",base+commission+bonus-deduction))
    }
    suspend fun syncoreAddTask(user:SynqrUser,businessId:String,title:String,description:String,priority:String){
        request("/rest/v1/syncore_tasks","POST",user.token,JSONObject().put("business_id",businessId).put("title",title).put("description",description).put("priority",priority).put("created_by",user.id))
    }
    suspend fun syncoreAddFinance(user:SynqrUser,businessId:String,kind:String,category:String,amount:Double,description:String){
        request("/rest/v1/syncore_finance_entries","POST",user.token,JSONObject().put("business_id",businessId).put("kind",kind).put("category",category).put("amount",amount).put("description",description).put("created_by",user.id))
    }
    suspend fun syncoreAddInventory(user:SynqrUser,businessId:String,name:String,unit:String,quantity:Double,minQuantity:Double,cost:Double){
        request("/rest/v1/syncore_inventory_items","POST",user.token,JSONObject().put("business_id",businessId).put("name",name).put("unit",unit).put("quantity",quantity).put("min_quantity",minQuantity).put("unit_cost",cost).put("created_by",user.id))
    }
    suspend fun syncoreAddEmployee(user:SynqrUser,businessId:String,name:String){
        request("/rest/v1/employees","POST",user.token,JSONObject().put("business_id",businessId).put("name",name).put("is_active",true))
    }
    suspend fun syncoreUpdateSchedule(user:SynqrUser,businessId:String,days:List<Int>,open:String,close:String){
        request("/rest/v1/rpc/syncore_update_business_hours","POST",user.token,JSONObject().put("p_business_id",businessId).put("p_days",JSONArray(days)).put("p_open_time",open).put("p_close_time",close))
    }
    suspend fun syncoreCompleteTask(user:SynqrUser,taskId:String){
        request("/rest/v1/syncore_tasks?id=eq.${enc(taskId)}","PATCH",user.token,JSONObject().put("status","done").put("completed_at",java.time.Instant.now().toString()))
    }

    suspend fun reviews(businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/reviews?select=id,rating,comment,created_at,client_name&business_id=eq.${enc(businessId)}&order=created_at.desc&limit=100"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun addReview(user:SynqrUser,businessId:String,bookingId:String,rating:Int,comment:String){
        request("/rest/v1/reviews","POST",user.token,JSONObject().put("business_id",businessId).put("client_id",user.id).put("booking_id",bookingId).put("rating",rating).put("comment",comment).put("client_name",user.name))
    }
    suspend fun favoriteBusinesses(user:SynqrUser):List<Biz>{
        val a=JSONArray(request("/rest/v1/favorites?select=businesses(id,slug,name,description,address,city,image_url,banner_url,business_categories(name))&user_id=eq.${enc(user.id)}",token=user.token))
        return (0 until a.length()).mapNotNull{a.getJSONObject(it).optJSONObject("businesses")?.let{x->Biz(x.getString("id"),x.optString("slug"),x.optString("name"),x.optJSONObject("business_categories")?.optString("name")?:"",x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")})}}
    }
    suspend fun toggleFavorite(user:SynqrUser,businessId:String){
        val a=JSONArray(request("/rest/v1/favorites?select=business_id&user_id=eq.${enc(user.id)}&business_id=eq.${enc(businessId)}",token=user.token))
        if(a.length()>0)request("/rest/v1/favorites?user_id=eq.${enc(user.id)}&business_id=eq.${enc(businessId)}","DELETE",user.token)
        else request("/rest/v1/favorites","POST",user.token,JSONObject().put("user_id",user.id).put("business_id",businessId))
    }



    suspend fun publicMember(syname:String):JSONObject{
        val a=JSONArray(request("/rest/v1/member_profiles?select=user_id,syname,display_name,bio,avatar_url,cover_url,visibility,is_frozen,frozen_until&syname=eq.${enc(syname)}&limit=1"))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun publicMemberBusinesses(userId:String):List<Biz>{
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,phone,image_url,banner_url,business_categories(name),status,open_time,close_time,days,timezone&owner_id=eq.${enc(userId)}&status=eq.approved&order=created_at.desc"))
        return (0 until a.length()).map{i->
            val x=a.getJSONObject(i)
            val cat=x.optJSONObject("business_categories")?.optString("name")?:x.optString("category")
            Biz(x.getString("id"),x.optString("slug"),x.optString("name"),cat,x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")},x.optString("open_time","09:00"),x.optString("close_time","18:00"),listOf(1,2,3,4,5,6),x.optString("timezone","Europe/Moscow"),x.optString("phone"))
        }
    }
    suspend fun nexusDirectory():List<JSONObject>{
        val a=JSONArray(request("/rest/v1/member_profiles?select=user_id,syname,display_name,bio,avatar_url,visibility&visibility=eq.public&is_frozen=eq.false&order=syname.asc&limit=100"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun nexusProfile(user:SynqrUser):JSONObject{
        val a=JSONArray(request("/rest/v1/member_profiles?select=syname,display_name,bio,visibility,allow_requests&user_id=eq.${enc(user.id)}&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun saveNexusProfile(user:SynqrUser,syname:String,displayName:String,bio:String,visibility:String){
        val row=JSONObject().put("user_id",user.id).put("syname",syname).put("display_name",displayName).put("bio",bio).put("visibility",visibility).put("allow_requests",true).put("updated_at",java.time.Instant.now().toString())
        if(nexusProfile(user).has("syname"))request("/rest/v1/member_profiles?user_id=eq.${enc(user.id)}","PATCH",user.token,row)
        else request("/rest/v1/member_profiles","POST",user.token,row)
    }

    suspend fun nexusLinks(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/nexus_links?select=*&order=created_at.desc&limit=300",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun groupMembers(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_group_members?select=*&order=created_at.desc&limit=300",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun groupStaff(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_group_staff?select=*&order=created_at.desc&limit=300",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun createFusion(user:SynqrUser,fromBusiness:String,toBusiness:String){
        request("/rest/v1/nexus_links","POST",user.token,JSONObject().put("kind","fusion").put("from_business_id",fromBusiness).put("to_business_id",toBusiness).put("status","pending"))
    }
    suspend fun answerNexusLink(user:SynqrUser,id:String,status:String){
        require(status=="accepted"||status=="declined")
        request("/rest/v1/nexus_links?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("status",status))
    }
    suspend fun inviteGroupBusiness(user:SynqrUser,groupId:String,businessId:String){
        request("/rest/v1/business_group_members","POST",user.token,JSONObject().put("group_id",groupId).put("business_id",businessId).put("invited_by",user.id))
    }
    suspend fun answerGroupBusiness(user:SynqrUser,id:String,status:String){
        require(status=="active"||status=="declined")
        request("/rest/v1/business_group_members?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("status",status))
    }
    suspend fun removeGroupBusiness(user:SynqrUser,id:String){
        request("/rest/v1/business_group_members?id=eq.${enc(id)}","DELETE",user.token)
    }
    suspend fun inviteGroupStaff(user:SynqrUser,groupId:String,syname:String,role:String){
        require(role=="manager"||role=="viewer")
        val a=JSONArray(request("/rest/v1/member_profiles?select=user_id&syname=eq.${enc(syname)}&visibility=eq.public&limit=1",token=user.token))
        if(a.length()==0)throw IllegalStateException("Публичный SYNAME не найден")
        request("/rest/v1/business_group_staff","POST",user.token,JSONObject().put("group_id",groupId).put("user_id",a.getJSONObject(0).getString("user_id")).put("role",role).put("invited_by",user.id))
    }
    suspend fun answerGroupStaff(user:SynqrUser,id:String,status:String){
        require(status=="active"||status=="declined")
        request("/rest/v1/business_group_staff?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("status",status))
    }
    suspend fun updateGroupStaffRole(user:SynqrUser,id:String,role:String){
        require(role=="manager"||role=="viewer")
        request("/rest/v1/business_group_staff?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("role",role))
    }
    suspend fun removeGroupStaff(user:SynqrUser,id:String){
        request("/rest/v1/business_group_staff?id=eq.${enc(id)}","DELETE",user.token)
    }
    suspend fun nexusGroups(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/business_groups?select=id,name,description,owner_id,created_at&order=created_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun createNexusGroup(user:SynqrUser,name:String,description:String){
        request("/rest/v1/business_groups","POST",user.token,JSONObject().put("owner_id",user.id).put("name",name).put("description",description))
        val created=JSONArray(request("/rest/v1/business_groups?select=id&owner_id=eq.${enc(user.id)}&name=eq.${enc(name)}&order=created_at.desc&limit=1",token=user.token))
        val publicBusinesses=businesses()
        val first=myBusinesses(user).firstOrNull{mine->publicBusinesses.any{it.id==mine.id}}
        if(created.length()>0&&first!=null)request("/rest/v1/business_group_members","POST",user.token,JSONObject().put("group_id",created.getJSONObject(0).getString("id")).put("business_id",first.id).put("invited_by",user.id).put("status","active"))
    }
    suspend fun requestNexusLink(user:SynqrUser,businessId:String){
        request("/rest/v1/nexus_links","POST",user.token,JSONObject().put("kind","loopa").put("from_user_id",user.id).put("to_business_id",businessId).put("status","pending"))
    }

    suspend fun telegramSettings(user:SynqrUser):JSONObject{
        val a=JSONArray(request("/rest/v1/profiles?select=telegram_id,telegram_2fa_enabled&id=eq.${enc(user.id)}&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun verifyTelegramCode(user:SynqrUser,code:String){
        val j=JSONObject(request("/functions/v1/telegram-auth","POST",user.token,JSONObject().put("action","verify-code").put("code",code)))
        if(!j.optBoolean("ok"))throw IllegalStateException(j.optString("error","Не удалось привязать Telegram"))
    }
    suspend fun setTelegram2fa(user:SynqrUser,enabled:Boolean){
        val j=JSONObject(request("/functions/v1/telegram-auth","POST",user.token,JSONObject().put("action","set-2fa").put("enabled",enabled)))
        if(!j.optBoolean("ok"))throw IllegalStateException(j.optString("error","Не удалось изменить настройку 2FA"))
    }
    suspend fun deleteAccount(user:SynqrUser){
        val j=JSONObject(request("/functions/v1/account-management","POST",user.token,JSONObject().put("userId",user.id)))
        if(!j.optBoolean("ok"))throw IllegalStateException(j.optString("error","Не удалось удалить аккаунт"))
    }
    suspend fun sendPasswordReset(email:String){request("/auth/v1/recover","POST",body=JSONObject().put("email",email).put("redirect_to","https://synqr.ru"))}
    suspend fun telegramActivity(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/telegram_account_activity?select=id,event,created_at&user_id=eq.${enc(user.id)}&order=created_at.desc&limit=50",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun profileDetails(user:SynqrUser):JSONObject{
        val a=JSONArray(request("/rest/v1/profiles?select=full_name,phone,city&id=eq.${enc(user.id)}&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun updateProfile(user:SynqrUser,name:String,phone:String,city:String){
        request("/rest/v1/profiles?id=eq.${enc(user.id)}","PATCH",user.token,JSONObject().put("full_name",name).put("phone",phone).put("city",city))
    }

    suspend fun myPromotions(user:SynqrUser,businessId:String):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/promotions?select=id,title,description,kind,value,starts_on,ends_on,status&business_id=eq.${enc(businessId)}&order=created_at.desc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun createPromotion(user:SynqrUser,businessId:String,title:String,description:String,kind:String,value:Int,starts:String,ends:String){
        request("/rest/v1/promotions","POST",user.token,JSONObject().put("business_id",businessId).put("title",title).put("description",description).put("kind",kind).put("value",value).put("starts_on",starts).put("ends_on",ends).put("status","active"))
    }
    suspend fun updatePromotionStatus(user:SynqrUser,id:String,status:String){
        request("/rest/v1/promotions?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("status",status))
    }
    suspend fun promotions():List<JSONObject>{
        val a=JSONArray(request("/rest/v1/promotions?select=id,title,description,image_url,kind,value,starts_on,ends_on,businesses(name)&status=eq.active&order=created_at.desc"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun wallet(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/synqre_ledger?select=id,amount,reason,kind,created_at&user_id=eq.${enc(user.id)}&order=created_at.desc&limit=100",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun referralCode(user:SynqrUser):String{
        val a=JSONArray(request("/rest/v1/profiles?select=ref_code&id=eq.${enc(user.id)}&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0).optString("ref_code") else ""
    }
    suspend fun sendFeedback(user:SynqrUser,topic:String,message:String){
        request("/rest/v1/feedback","POST",user.token,JSONObject().put("user_id",user.id).put("user_name",user.name).put("type","question").put("topic",topic).put("message",message).put("status","new"))
    }

    suspend fun adminUsers(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/profiles?select=id,full_name,email,role,created_at&order=created_at.desc&limit=200",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun adminFeedback(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/feedback?select=id,user_name,topic,message,status,reply,created_at&order=created_at.desc&limit=200",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun adminReplyFeedback(user:SynqrUser,id:String,reply:String){
        request("/rest/v1/feedback?id=eq.${enc(id)}","PATCH",user.token,JSONObject().put("reply",reply).put("status","answered"))
    }
    suspend fun adminBlockUser(user:SynqrUser,target:String,reason:String,days:Int?){
        val body=JSONObject().put("p_user",target).put("p_reason",reason);if(days!=null)body.put("p_days",days)
        request("/rest/v1/rpc/admin_block_user","POST",user.token,body)
    }
    suspend fun adminUnblockUser(user:SynqrUser,target:String){
        request("/rest/v1/rpc/admin_unblock_user","POST",user.token,JSONObject().put("p_user",target))
    }
    suspend fun adminAdjustSynqre(user:SynqrUser,target:String,amount:Int,reason:String){
        request("/rest/v1/rpc/admin_adjust_synqre","POST",user.token,JSONObject().put("p_user",target).put("p_amount",amount).put("p_reason",reason))
    }

    suspend fun currentSubscription(user:SynqrUser,businessId:String):JSONObject{
        val a=JSONArray(request("/rest/v1/subscriptions?select=plan,price_rub,status,plan_start,current_period_end&business_id=eq.${enc(businessId)}&order=plan_start.desc&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun subscriptionPlans():List<JSONObject>{
        val a=JSONArray(request("/rest/v1/subscription_plans?select=plan,price_rub,max_services,max_employees,max_promos,features,active&active=eq.true&order=price_rub.asc"))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun adminSetPlan(user:SynqrUser,businessId:String,plan:String,days:Int){
        request("/rest/v1/rpc/admin_set_plan","POST",user.token,JSONObject().put("p_biz",businessId).put("p_plan",plan).put("p_days",days))
    }

    suspend fun verificationRequest(user:SynqrUser,businessId:String):JSONObject{
        val a=JSONArray(request("/rest/v1/verification_requests?select=id,link,status,reason,created_at&business_id=eq.${enc(businessId)}&order=created_at.desc&limit=1",token=user.token))
        return if(a.length()>0)a.getJSONObject(0) else JSONObject()
    }
    suspend fun requestVerification(user:SynqrUser,businessId:String,link:String){
        request("/rest/v1/verification_requests","POST",user.token,JSONObject().put("business_id",businessId).put("link",link).put("status","pending"))
    }
    suspend fun adminVerificationRequests(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/verification_requests?select=id,business_id,link,status,reason,created_at,businesses(name)&status=eq.pending&order=created_at.asc",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun adminDecideVerification(user:SynqrUser,id:String,approved:Boolean,reason:String){
        request("/rest/v1/rpc/admin_decide_verification","POST",user.token,JSONObject().put("p_id",id).put("p_ok",approved).put("p_reason",reason))
    }

    suspend fun adminVerifications(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/verification_requests?select=id,business_id,link,status,reason,created_at,businesses(name,city,slug)&order=created_at.desc&limit=200",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun adminVerifiedBusinesses(user:SynqrUser):List<Biz>{
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,phone,image_url,banner_url,business_categories(name),status,open_time,close_time,days,timezone&verified=eq.true&order=name",token=user.token))
        return (0 until a.length()).map{i->val x=a.getJSONObject(i);Biz(x.getString("id"),x.optString("slug"),x.optString("name"),x.optJSONObject("business_categories")?.optString("name")?:x.optString("category"),x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")},x.optString("open_time","09:00"),x.optString("close_time","18:00"),listOf(1,2,3,4,5,6),x.optString("timezone","Europe/Moscow"),x.optString("phone"))}
    }
    suspend fun decideVerification(user:SynqrUser,id:String,approved:Boolean,reason:String=""){
        request("/rest/v1/rpc/admin_decide_verification","POST",user.token,JSONObject().put("p_id",id).put("p_ok",approved).put("p_reason",reason))
    }
    suspend fun revokeVerification(user:SynqrUser,businessId:String,reason:String){
        request("/rest/v1/rpc/admin_revoke_verification","POST",user.token,JSONObject().put("p_biz",businessId).put("p_reason",reason))
    }
    suspend fun pendingBusinesses(user:SynqrUser):List<Biz>{
        val a=JSONArray(request("/rest/v1/businesses?select=id,slug,name,description,address,city,phone,image_url,banner_url,status,business_categories(name)&status=eq.pending&order=created_at.asc",token=user.token))
        return (0 until a.length()).map{val x=a.getJSONObject(it);Biz(x.getString("id"),x.optString("slug"),x.optString("name"),x.optJSONObject("business_categories")?.optString("name")?:"",x.optString("city"),x.optString("address"),x.optString("description"),x.optString("banner_url").ifBlank{x.optString("image_url")})}
    }
    suspend fun moderateBusiness(user:SynqrUser,businessId:String,approve:Boolean,reason:String=""){
        request("/rest/v1/rpc/admin_set_business_status","POST",user.token,JSONObject().put("p_biz",businessId).put("p_status",if(approve)"approved" else "rejected").put("p_reason",reason))
    }
    suspend fun notifications(user:SynqrUser):List<JSONObject>{
        val a=JSONArray(request("/rest/v1/notifications?select=id,title,body,is_read,created_at&user_id=eq.${enc(user.id)}&order=created_at.desc&limit=100",token=user.token))
        return (0 until a.length()).map{a.getJSONObject(it)}
    }
    suspend fun markNotificationRead(user:SynqrUser,id:String){
        request("/rest/v1/notifications?id=eq.${enc(id)}&user_id=eq.${enc(user.id)}","PATCH",user.token,JSONObject().put("is_read",true))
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
    SideEffect{Api.onSessionRefreshed={access,refresh->prefs.edit().putString("token",access).putString("refresh",refresh).apply()}}
    var user by remember { mutableStateOf<SynqrUser?>(null) }
    var ready by remember { mutableStateOf(false) }
    LaunchedEffect(Unit){
        val id=prefs.getString("id",null);val token=prefs.getString("token",null)
        val refresh=prefs.getString("refresh",null);val email=prefs.getString("email","")?:""
        if(id!=null&&token!=null&&refresh!=null){runCatching{Api.restoreSession(id,email,token,refresh)}.onSuccess{user=it;prefs.edit().putString("token",it.token).putString("refresh",it.refresh).apply()}.onFailure{prefs.edit().clear().apply()}}
        delay(2600)
        ready=true
    }
    val nav= rememberNavController()
    MaterialTheme(colorScheme=lightColorScheme(primary=Blue,secondary=Teal,background=Canvas,surface=Color.White,onSurface=Ink,onBackground=Ink)){
        if(!ready){StartupSplash()}
        else Scaffold(containerColor=Canvas,bottomBar={
            NavigationBar(containerColor=Color.White){
                val current=nav.currentBackStackEntryAsState().value?.destination?.route
                NavigationBarItem(selected=current=="home",onClick={nav.navigate("home"){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(Icons.Default.Home,null)},label={Text("Главная",fontSize=10.sp)})
                NavigationBarItem(selected=current=="promo",onClick={nav.navigate("promo"){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(Icons.Default.Percent,null)},label={Text("Акции",fontSize=10.sp)})
                NavigationBarItem(selected=current=="wallet",onClick={nav.navigate("wallet"){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(Icons.Default.AccountBalanceWallet,null)},label={Text("Кошелёк",fontSize=10.sp)})
                NavigationBarItem(selected=current=="qr",onClick={nav.navigate("qr"){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(Icons.Default.QrCode2,null)},label={Text("QR",fontSize=10.sp)})
                NavigationBarItem(selected=current=="profile",onClick={nav.navigate("profile"){launchSingleTop=true;popUpTo("home"){saveState=true};restoreState=true}},icon={Icon(Icons.Default.Person,null)},label={Text("Профиль",fontSize=10.sp)})
            }
        }){pad->
            NavHost(nav,"home",Modifier.padding(pad),enterTransition={fadeIn(tween(220))+slideInHorizontally{it/10}},exitTransition={fadeOut(tween(160))+slideOutHorizontally{-it/12}},popEnterTransition={fadeIn(tween(180))+slideInHorizontally{-it/12}},popExitTransition={fadeOut(tween(160))+slideOutHorizontally{it/12}}){
                composable("home"){HomeScreen(nav)}
                composable("catalog"){CatalogScreen(nav)}
                composable("search"){SearchScreen(nav)}
                composable("business/{id}"){entry->BusinessScreen(entry.arguments?.getString("id")?:"",user,nav)}
                composable("booking/{businessId}/{serviceId}"){entry->BookingScreen(entry.arguments?.getString("businessId")?:"",entry.arguments?.getString("serviceId")?:"",user,nav)}
                composable("bookings"){BookingsScreen(user,nav)}
                composable("profile"){ProfileScreen(user,nav){user=null;Api.clearSession();prefs.edit().clear().apply();nav.navigate("home"){popUpTo("home"){inclusive=true}}}}
                composable("auth"){AuthScreen({u->user=u;if(u!=null){Api.setSession(u);prefs.edit().putString("id",u.id).putString("email",u.email).putString("token",u.token).putString("refresh",u.refresh).apply()}else prefs.edit().clear().apply();nav.popBackStack()})}
                composable("business"){BusinessCabinetScreen(user,nav)}
                composable("notifications"){NotificationsScreen(user,nav)}
                composable("admin"){AdminScreen(user,nav)}
                composable("promo"){PromoScreen(nav)}
                composable("wallet"){WalletScreen(user,nav)}
                composable("qr"){QrScreen(user,nav)}
                composable("scanner"){QrScannerScreen(nav)}
                composable("support"){SupportScreen(user,nav)}
                composable("syncore"){SyncoreScreen(user,nav)}
                composable("nexus"){NexusScreen(user,nav)}
                composable("member/{syname}"){entry->PublicMemberScreen(entry.arguments?.getString("syname").orEmpty(),nav)}
                composable("subscription"){SubscriptionScreen(user,nav)}
                composable("crm"){CrmScreen(user,nav)}
                composable("loyalty"){LoyaltyScreen(user,nav)}
                composable("promotion-manager"){PromotionManagerScreen(user,nav)}
                composable("verification"){VerificationScreen(user,nav)}
                composable("security"){SecurityScreen(user,nav){user=null;Api.clearSession();prefs.edit().clear().apply();nav.navigate("auth"){popUpTo("home"){inclusive=true}}}}
                composable("favorites"){FavoritesScreen(user,nav)}
            }
        }
    }
}

@Composable private fun StartupSplash(){
    var phase by remember{mutableIntStateOf(0)}
    val scan= remember{Animatable(0f)}
    val reveal= remember{Animatable(0f)}
    val taglineAlpha by animateFloatAsState(if(phase>=2)1f else 0f,tween(500),label="tagline")
    LaunchedEffect(Unit){
        scan.animateTo(1f,tween(1100,easing=LinearEasing))
        phase=1
        delay(140)
        reveal.animateTo(1f,tween(1150,easing=FastOutSlowInEasing))
        phase=2
    }
    Box(Modifier.fillMaxSize().background(Navy),contentAlignment=Alignment.Center){
        Column(horizontalAlignment=Alignment.CenterHorizontally){
            Crossfade(targetState=phase>=1,animationSpec=tween(500),label="qr-to-logo"){showLogo->
                if(showLogo)LogoMark(150) else {
                    val qr= remember { QRCodeWriter().encode("https://synqr.ru",BarcodeFormat.QR_CODE,420,420) }
                    Canvas(Modifier.size(176.dp).padding(12.dp)){
                        val n=qr.width;val cell=size.width/n
                        for(r in 0 until n)for(col in 0 until n)if(qr[col,r]){
                            drawRect(Color(0xFF42BDFE),Offset(col*cell,r*cell),androidx.compose.ui.geometry.Size(cell*.96f,cell*.96f))
                        }
                        val y=size.height*scan.value
                        drawLine(Color.Cyan,Offset(0f,y),Offset(size.width,y),strokeWidth=4.dp.toPx())
                        drawLine(Color.Cyan.copy(alpha=.22f),Offset(0f,y-18.dp.toPx()),Offset(size.width,y-18.dp.toPx()),strokeWidth=14.dp.toPx())
                    }
                }
            }
            Spacer(Modifier.height(24.dp))
            Text("SYNQR",fontSize=34.sp,fontWeight=FontWeight.Black,letterSpacing=3.sp,color=Color.White,
                modifier=Modifier.drawWithContent{
                    drawContext.canvas.save()
                    drawContext.canvas.clipRect(0f,0f,size.width*reveal.value,size.height)
                    drawContent()
                    drawContext.canvas.restore()
                })
            Spacer(Modifier.height(8.dp))
            Box(Modifier.width(186.dp).height(3.dp).clip(RoundedCornerShape(5.dp)).background(Color.White.copy(.12f))){
                Box(Modifier.fillMaxHeight().fillMaxWidth(reveal.value).background(Brush.horizontalGradient(listOf(Blue,Color.Cyan))))
            }
            Spacer(Modifier.height(14.dp))
            Text("ВОЗМОЖНОСТИ",fontSize=11.sp,letterSpacing=5.sp,color=Color.White.copy(alpha=.78f*taglineAlpha))
        }
    }
}
