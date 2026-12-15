package in.dattadairy.config;

import in.dattadairy.domain.*;
import in.dattadairy.repo.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class BootstrapAdmin {
    @Bean
    CommandLineRunner bootstrap(UserRepository users, PasswordEncoder encoder,
            @Value("${app.bootstrap.admin-email}") String email,
            @Value("${app.bootstrap.admin-password}") String password) {
        return args -> {
            if (email != null && !email.isBlank() && password != null && !password.isBlank()
                    && users.findByEmail(email).isEmpty())
                users.save(new AppUser("System Administrator", email, encoder.encode(password), Role.SUPER_ADMIN));
        };
    }
}
