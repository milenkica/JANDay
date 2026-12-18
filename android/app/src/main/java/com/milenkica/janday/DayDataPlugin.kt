package com.milenkica.janday

import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.os.SystemClock
import android.provider.Settings
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin

private class DayDatabase(context: Context) : SQLiteOpenHelper(context, "janday.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE day_state (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw IllegalStateException("Unsupported database version $oldVersion")
    }
}

@CapacitorPlugin(name = "DayData")
class DayDataPlugin : Plugin() {
    private val database by lazy { DayDatabase(context) }

    @PluginMethod
    fun load(call: PluginCall) {
        try {
            database.readableDatabase.rawQuery("SELECT payload FROM day_state WHERE id = 1", null).use { cursor ->
                val result = JSObject()
                if (cursor.moveToFirst()) result.put("state", cursor.getString(0))
                call.resolve(result)
            }
        } catch (error: Exception) {
            call.reject("Could not load local data", error)
        }
    }

    @PluginMethod
    fun save(call: PluginCall) {
        val state = call.getString("state") ?: return call.reject("Missing state")
        try {
            val values = ContentValues().apply { put("id", 1); put("payload", state) }
            if (database.writableDatabase.insertWithOnConflict("day_state", null, values, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                call.reject("Could not save local data")
            } else {
                call.resolve()
            }
        } catch (error: Exception) {
            call.reject("Could not save local data", error)
        }
    }

    @PluginMethod
    fun clear(call: PluginCall) {
        try {
            database.writableDatabase.delete("day_state", null, null)
            call.resolve()
        } catch (error: Exception) {
            call.reject("Could not clear local data", error)
        }
    }

    @PluginMethod
    fun importBackup(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        startActivityForResult(call, intent, "importResult")
    }

    @ActivityCallback
    fun importResult(call: PluginCall, result: ActivityResult) {
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            call.resolve(JSObject())
            return
        }
        try {
            val input = context.contentResolver.openInputStream(uri) ?: throw IllegalStateException("Cannot open document")
            val bytes = input.use { stream ->
                val output = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while (true) {
                    val count = stream.read(buffer)
                    if (count < 0) break
                    if (output.size() + count > 5 * 1024 * 1024) throw IllegalArgumentException("Backup is too large")
                    output.write(buffer, 0, count)
                }
                output.toByteArray()
            }
            call.resolve(JSObject().put("state", String(bytes, Charsets.UTF_8)))
        } catch (error: Exception) {
            call.reject("Could not read backup", error)
        }
    }

    @PluginMethod
    fun clock(call: PluginCall) {
        val boot = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1)
        call.resolve(JSObject()
            .put("wallMs", System.currentTimeMillis())
            .put("monoMs", SystemClock.elapsedRealtime())
            .put("bootId", "android-$boot"))
    }

    @PluginMethod
    fun export(call: PluginCall) {
        if (call.getString("state") == null) return call.reject("Missing export data")
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/json"
            putExtra(Intent.EXTRA_TITLE, "janday-data.json")
        }
        startActivityForResult(call, intent, "exportResult")
    }

    @ActivityCallback
    fun exportResult(call: PluginCall, result: ActivityResult) {
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            call.resolve(JSObject().put("saved", false))
            return
        }
        try {
            val state = call.getString("state") ?: throw IllegalStateException("Missing export data")
            val output = context.contentResolver.openOutputStream(uri) ?: throw IllegalStateException("Cannot open document")
            output.bufferedWriter(Charsets.UTF_8).use { it.write(state) }
            call.resolve(JSObject().put("saved", true))
        } catch (error: Exception) {
            call.reject("Could not export data", error)
        }
    }
}
