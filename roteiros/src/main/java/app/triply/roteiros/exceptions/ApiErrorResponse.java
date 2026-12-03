package app.triply.roteiros.exceptions;

import java.util.Map;

import com.fasterxml.jackson.annotation.JsonInclude;

/** Corpo de erro, no mesmo formato da API do Next: {"error": {"code", "message", "fields"?}}. */
public record ApiErrorResponse(Body error) {

    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    public record Body(String code, String message, Map<String, String> fields) {
    }

    public static ApiErrorResponse of(String code, String message, Map<String, String> fields) {
        return new ApiErrorResponse(new Body(code, message, fields));
    }
}
