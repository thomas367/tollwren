import type { PasswordHasher } from '#modules/identity/application/ports/passwordHasher.ts';
import { User } from '#modules/identity/domain/entities/user.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import { validatePassword } from '#modules/identity/domain/policies/passwordPolicy.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface RegisterUserInput {
    id: string;
    email: string;
    password: string;
}

export interface RegisterUserResult {
    id: string;
    email: string;
    role: UserRole;
    isActive: boolean;
}

export class RegisterUser {
    private readonly userRepository: UserRepository;
    private readonly passwordHasher: PasswordHasher;

    constructor(userRepository: UserRepository, passwordHasher: PasswordHasher) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
    }

    async execute(input: RegisterUserInput): Promise<RegisterUserResult> {
        const email = new Email(input.email);

        validatePassword(input.password);

        const existingUser = await this.userRepository.findByEmail(email);

        if (existingUser) {
            throw new EmailAlreadyExistsError();
        }

        const passwordHash = await this.passwordHasher.hash(input.password);

        const user = new User({
            id: input.id,
            email,
            passwordHash,
            role: UserRole.USER,
            isActive: true,
        });

        await this.userRepository.save(user);

        return {
            id: user.id,
            email: user.email.email,
            role: user.role,
            isActive: user.isActive,
        };
    }
}
