
package in.dattadairy.api;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.Objects;

@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> validation(MethodArgumentNotValidException e) {

        return ResponseEntity.badRequest().body(
                Map.of(
                        "message", "Validation failed",
                        "errors", e.getBindingResult()
                                .getFieldErrors()
                                .stream()
                                .map(x -> x.getField() + ": " + x.getDefaultMessage())
                                .toList()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> other(Exception e) {

        if (e instanceof ResponseStatusException r) {
            return ResponseEntity.status(r.getStatusCode())
                    .body(Map.of(
                            "message",
                            Objects.toString(r.getReason(), "Request failed")));
        }

        // Print actual error and complete stack trace in backend console
        log.error("UNHANDLED API ERROR:", e);

        return ResponseEntity.internalServerError()
                .body(Map.of("message", "Internal server error"));
    }
}

// package in.dattadairy.api;

// import org.springframework.http.*;
// import org.springframework.web.bind.MethodArgumentNotValidException;
// import org.springframework.web.bind.annotation.*;
// import java.util.*;

// @RestControllerAdvice
// public class ApiExceptionHandler {
// @ExceptionHandler(MethodArgumentNotValidException.class)
// ResponseEntity<?> validation(MethodArgumentNotValidException e) {
// return ResponseEntity.badRequest().body(Map.of("message", "Validation
// failed", "errors", e.getBindingResult()
// .getFieldErrors().stream().map(x -> x.getField() + ": " +
// x.getDefaultMessage()).toList()));
// }

// @ExceptionHandler(Exception.class)
// ResponseEntity<?> other(Exception e) {
// if (e instanceof org.springframework.web.server.ResponseStatusException r)
// return ResponseEntity.status(r.getStatusCode())
// .body(Map.of("message", Objects.toString(r.getReason(), "Request failed")));
// return ResponseEntity.status(500).body(Map.of("message", "Internal server
// error"));
// }
// }
